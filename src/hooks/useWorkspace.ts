"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { ApiErrorBody, ChatMessage, ScoredChunk, StoredDocument } from "@/types";
import { chunkDocument } from "@/lib/chunker";
import { SUMMARY_PASSAGES, TOP_K, embeddingText } from "@/lib/retrievalConfig";
import { isSummaryQuestion, summaryContext } from "@/lib/summary";
import { extractDocument, ExtractionError, validateFile } from "@/lib/documentProcessor";
import { embedBatch, embedQuery, loadModel, onModelProgress } from "@/lib/embeddings";
import { DEFAULT_MODEL, isAllowedModel } from "@/lib/models";
import { buildCitations, LIMITS, toPassages } from "@/lib/rag";
import { clearAll, deleteDocument, loadAll, saveDocument, startSession } from "@/lib/storage";
import { generateId } from "@/lib/utils";
import { vectorStore } from "@/lib/vectorStore";

export type EngineStatus =
  | { state: "loading"; progress: number }
  | { state: "ready" }
  | { state: "error"; message: string };

export interface UploadTask {
  id: string;
  name: string;
  stage: "queued" | "reading" | "indexing" | "saving";
  progress: number; // 0..1 for the current stage
}

const CHAT_KEY = "mdr_chat";
const MODEL_KEY = "mdr_model";

function loadChat(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(CHAT_KEY);
    const parsed = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
    // A message that was streaming when the page closed is no longer live.
    return parsed.map((m) => (m.status === "streaming" ? { ...m, status: "done" } : m));
  } catch {
    return [];
  }
}

export function useWorkspace() {
  const [hydrated, setHydrated] = useState(false);
  const [engine, setEngine] = useState<EngineStatus>({ state: "loading", progress: 0 });
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [uploads, setUploads] = useState<UploadTask[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [model, setModelState] = useState(DEFAULT_MODEL);
  const [isAnswering, setIsAnswering] = useState(false);

  const queueRef = useRef<{ task: UploadTask; file: File }[]>([]);
  const processingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const documentsRef = useRef<StoredDocument[]>([]);
  documentsRef.current = documents;

  /* ---------- AI engine (embedding model) ---------- */

  const startEngine = useCallback(() => {
    setEngine({ state: "loading", progress: 0 });
    loadModel()
      .then(() => setEngine({ state: "ready" }))
      .catch((err: Error) =>
        setEngine({
          state: "error",
          message: err.message.includes("too long")
            ? err.message
            : "The AI engine could not be downloaded. Check your connection.",
        })
      );
  }, []);

  useEffect(() => {
    const off = onModelProgress((p) =>
      setEngine((e) => (e.state === "loading" ? { state: "loading", progress: p } : e))
    );
    startEngine();
    return () => {
      off();
    };
  }, [startEngine]);

  /* ---------- Restore session ---------- */

  useEffect(() => {
    (async () => {
      try {
        const isRefresh = await startSession();
        const savedModel = localStorage.getItem(MODEL_KEY);
        if (savedModel && isAllowedModel(savedModel)) setModelState(savedModel);
        if (isRefresh) {
          const { documents: docs, chunks } = await loadAll();
          vectorStore.replaceAll(chunks);
          setDocuments(docs);
          setMessages(loadChat());
        }
      } catch (err) {
        console.error("Restore failed", err);
        toast.error("Couldn't restore your previous session.");
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const settled = messages.filter((m) => m.status !== "streaming").slice(-50);
    try {
      sessionStorage.setItem(CHAT_KEY, JSON.stringify(settled));
    } catch {
      // Storage full: the conversation simply won't survive a refresh.
    }
  }, [messages, hydrated]);

  const setModel = useCallback((id: string) => {
    if (!isAllowedModel(id)) return;
    setModelState(id);
    localStorage.setItem(MODEL_KEY, id);
  }, []);

  /* ---------- Uploads ---------- */

  const updateTask = (id: string, patch: Partial<UploadTask>) =>
    setUploads((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    while (queueRef.current.length) {
      const { task, file } = queueRef.current.shift()!;
      const check = validateFile(file);
      try {
        if (!check.ok) throw new ExtractionError(check.reason);
        updateTask(task.id, { stage: "reading", progress: 0 });
        const extracted = await extractDocument(file, check.kind, (p) =>
          updateTask(task.id, { progress: p })
        );

        const documentId = generateId();
        const chunks = chunkDocument(extracted.pages, { documentId, fileName: file.name });
        updateTask(task.id, { stage: "indexing", progress: 0 });
        const vectors = await embedBatch(
          chunks.map(embeddingText),
          (done, total) => updateTask(task.id, { progress: done / total })
        );
        chunks.forEach((c, i) => (c.embedding = vectors[i]));

        updateTask(task.id, { stage: "saving", progress: 1 });
        const doc: StoredDocument = {
          id: documentId,
          name: file.name,
          kind: check.kind,
          size: file.size,
          pageCount: extracted.pageCount,
          chunkCount: chunks.length,
          addedAt: Date.now(),
        };
        await saveDocument(doc, chunks);
        vectorStore.add(chunks);
        setDocuments((d) => [...d, doc]);
        toast.success(`${file.name} is ready`, {
          description: `${chunks.length} passages indexed`,
        });
      } catch (err) {
        console.error("Upload failed", err);
        const reason =
          err instanceof ExtractionError
            ? err.message
            : err instanceof Error && err.name === "QuotaExceededError"
              ? "Your browser is out of storage space. Remove a document and try again."
              : "Something went wrong while reading this file.";
        toast.error(`Couldn't add ${file.name}`, { description: reason });
      } finally {
        setUploads((list) => list.filter((t) => t.id !== task.id));
      }
    }
    processingRef.current = false;
  }, []);

  const addFiles = useCallback(
    (files: File[]) => {
      const queuedNames = new Set(queueRef.current.map((q) => q.file.name + q.file.size));
      for (const file of files) {
        const key = file.name + file.size;
        const duplicate =
          documentsRef.current.some((d) => d.name + d.size === key) || queuedNames.has(key);
        if (duplicate) {
          toast(`${file.name} is already in your workspace`);
          continue;
        }
        const check = validateFile(file);
        if (!check.ok) {
          toast.error(`Couldn't add ${file.name}`, { description: check.reason });
          continue;
        }
        const task: UploadTask = { id: generateId(), name: file.name, stage: "queued", progress: 0 };
        queuedNames.add(key);
        queueRef.current.push({ task, file });
        setUploads((list) => [...list, task]);
      }
      void processQueue();
    },
    [processQueue]
  );

  const removeDocument = useCallback(async (id: string) => {
    const doc = documentsRef.current.find((d) => d.id === id);
    try {
      await deleteDocument(id);
      vectorStore.removeDocument(id);
      setDocuments((d) => d.filter((x) => x.id !== id));
      if (doc) toast.success(`Removed ${doc.name}`);
    } catch {
      toast.error("Couldn't remove the document. Please try again.");
    }
  }, []);

  const resetWorkspace = useCallback(async () => {
    abortRef.current?.abort();
    try {
      await clearAll();
      vectorStore.clear();
      setDocuments([]);
      setMessages([]);
      sessionStorage.removeItem(CHAT_KEY);
      toast.success("Workspace cleared");
    } catch {
      toast.error("Couldn't clear the workspace. Please try again.");
    }
  }, []);

  /* ---------- Chat ---------- */

  const patchMessage = (id: string, patch: Partial<ChatMessage>) =>
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const ask = useCallback(
    async (rawQuestion: string, historySource?: ChatMessage[]) => {
      const question = rawQuestion.trim().slice(0, LIMITS.questionChars);
      if (!question || isAnswering) return;
      if (vectorStore.size === 0) {
        toast.error("Add a document first");
        return;
      }

      const prior = (historySource ?? messages).filter((m) => m.status !== "error");
      const history = prior.slice(-LIMITS.historyMessages).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const userMsg: ChatMessage = { id: generateId(), role: "user", content: question, timestamp: Date.now() };
      const botId = generateId();
      setMessages([
        ...(historySource ?? messages),
        userMsg,
        { id: botId, role: "assistant", content: "", status: "streaming", timestamp: Date.now() },
      ]);
      setIsAnswering(true);

      const controller = new AbortController();
      abortRef.current = controller;
      let text = "";
      let scored: ScoredChunk[] = [];

      try {
        const hits = vectorStore.search(await embedQuery(question), TOP_K);
        // Summary questions match no single passage, so they get passages
        // spread across the documents instead of only the closest ones.
        scored = isSummaryQuestion(question)
          ? summaryContext(hits, [...vectorStore.all()], SUMMARY_PASSAGES)
          : hits;
        if (scored.length === 0) {
          patchMessage(botId, {
            status: "done",
            content:
              "I couldn't find anything related to that in your documents. Try rephrasing, or ask about a topic the document covers.",
            citations: [],
          });
          return;
        }

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ question, passages: toPassages(scored), history, model }),
        });

        if (!res.ok || !res.body) {
          const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
          throw new Error(body?.error?.message || "The server could not answer. Please try again.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let frame = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
          // Batch renders to one per animation frame to keep scrolling smooth.
          if (!frame) {
            frame = requestAnimationFrame(() => {
              frame = 0;
              patchMessage(botId, { content: text });
            });
          }
        }
        cancelAnimationFrame(frame);
        text += decoder.decode();
        if (!text.trim()) throw new Error("The AI returned an empty answer. Please try again.");
        patchMessage(botId, { content: text, status: "done", citations: buildCitations(text, scored) });
      } catch (err) {
        if (controller.signal.aborted) {
          patchMessage(botId, {
            content: text ? `${text}\n\n_Stopped._` : "_Stopped before an answer was generated._",
            status: "done",
            citations: buildCitations(text, scored),
          });
        } else {
          patchMessage(botId, {
            status: "error",
            content: err instanceof Error ? err.message : "Something went wrong. Please try again.",
          });
        }
      } finally {
        abortRef.current = null;
        setIsAnswering(false);
      }
    },
    [isAnswering, messages, model]
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  /** Re-asks the question that produced a failed answer. */
  const retry = useCallback(
    (failedId: string) => {
      const index = messages.findIndex((m) => m.id === failedId);
      const question = messages[index - 1];
      if (index < 1 || question?.role !== "user") return;
      void ask(question.content, messages.slice(0, index - 1));
    },
    [ask, messages]
  );

  return {
    hydrated,
    engine,
    retryEngine: startEngine,
    documents,
    uploads,
    addFiles,
    removeDocument,
    resetWorkspace,
    messages,
    isAnswering,
    ask,
    stop,
    retry,
    model,
    setModel,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
