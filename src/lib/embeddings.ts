/**
 * Client for the embedding Web Worker. Running Transformers.js off the main
 * thread keeps typing, scrolling and animations smooth while large documents
 * are being indexed.
 */

type Pending = {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
};

type WorkerMessage =
  | { id: number; type: "ready" }
  | { id: number; type: "result"; vectors: number[][] }
  | { id: number; type: "error"; message: string }
  | { type: "progress"; file?: string; loaded: number; total: number };

export type ModelProgressListener = (fraction: number) => void;

const BATCH_SIZE = 16;
const LOAD_TIMEOUT_MS = 120_000;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();
const progressListeners = new Set<ModelProgressListener>();
const fileProgress = new Map<string, { loaded: number; total: number }>();
let loadPromise: Promise<void> | null = null;

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("../workers/embedding.worker.ts", import.meta.url), {
    type: "module",
  });
  worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
    const msg = event.data;
    if (msg.type === "progress") {
      fileProgress.set(msg.file ?? "model", { loaded: msg.loaded, total: msg.total });
      let loaded = 0;
      let total = 0;
      fileProgress.forEach((f) => {
        loaded += f.loaded;
        total += f.total;
      });
      const fraction = total ? loaded / total : 0;
      progressListeners.forEach((l) => l(fraction));
      return;
    }
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    if (msg.type === "error") entry.reject(new Error(msg.message));
    else if (msg.type === "result") entry.resolve(msg.vectors);
    else entry.resolve(undefined);
  };
  worker.onerror = (event) => {
    const error = new Error(event.message || "Embedding worker crashed");
    pending.forEach((p) => p.reject(error));
    pending.clear();
    worker?.terminate();
    worker = null;
    loadPromise = null;
  };
  return worker;
}

function request<T>(payload: { type: "load" } | { type: "embed"; texts: string[] }): Promise<T> {
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    getWorker().postMessage({ id, ...payload });
  });
}

export function onModelProgress(listener: ModelProgressListener): () => void {
  progressListeners.add(listener);
  return () => progressListeners.delete(listener);
}

/** Downloads (first visit) or loads from cache the embedding model. Idempotent. */
export function loadModel(): Promise<void> {
  if (!loadPromise) {
    let timer: ReturnType<typeof setTimeout>;
    loadPromise = Promise.race([
      request<void>({ type: "load" }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("The AI model took too long to download.")),
          LOAD_TIMEOUT_MS
        );
      }),
    ]).finally(() => clearTimeout(timer));
    loadPromise.catch(() => {
      loadPromise = null;
    });
  }
  return loadPromise;
}

export async function embedQuery(text: string): Promise<number[]> {
  await loadModel();
  const [vector] = await request<number[][]>({ type: "embed", texts: [text] });
  return vector;
}

export async function embedBatch(
  texts: string[],
  onProgress?: (done: number, total: number) => void
): Promise<number[][]> {
  await loadModel();
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    out.push(...(await request<number[][]>({ type: "embed", texts: batch })));
    onProgress?.(Math.min(i + BATCH_SIZE, texts.length), texts.length);
  }
  return out;
}
