"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowUp, BookOpenText, FileUp, RotateCw, Square } from "lucide-react";
import type { ChatMessage } from "@/types";
import { LIMITS } from "@/lib/rag";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Markdown } from "./Markdown";

interface ChatPanelProps {
  messages: ChatMessage[];
  hasDocuments: boolean;
  isAnswering: boolean;
  selectedId: string | null;
  onAsk: (question: string) => void;
  onStop: () => void;
  onRetry: (id: string) => void;
  onCite: (messageId: string, ref: number) => void;
  onSelect: (messageId: string) => void;
  onUploadClick: () => void;
}

const SUGGESTIONS = [
  "Summarize this document in five bullet points",
  "What are the key findings or conclusions?",
  "List the important dates, names and figures",
];

const STREAMING_REFS = new Set([1, 2, 3, 4, 5, 6]);

export function ChatPanel(props: ChatPanelProps) {
  const { messages, hasDocuments, isAnswering, onAsk } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // Follow new content only while the user is already at the bottom.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label="Conversation">
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8"
        aria-live="polite"
        aria-busy={isAnswering}
      >
        {messages.length === 0 ? (
          <EmptyState hasDocuments={hasDocuments} onAsk={onAsk} onUploadClick={props.onUploadClick} />
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end animate-fade-up">
                  <p className="brand-gradient max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md px-4 py-2.5 text-body text-white shadow-neu-sm">
                    {m.content}
                  </p>
                </div>
              ) : (
                <AssistantMessage key={m.id} message={m} {...props} />
              )
            )}
          </div>
        )}
      </div>

      <Composer
        disabled={!hasDocuments}
        isAnswering={isAnswering}
        onSubmit={(q) => {
          stickToBottom.current = true;
          onAsk(q);
        }}
        onStop={props.onStop}
      />
    </section>
  );
}

function AssistantMessage({
  message,
  selectedId,
  onRetry,
  onCite,
  onSelect,
}: { message: ChatMessage } & ChatPanelProps) {
  const citations = message.citations ?? [];
  const streaming = message.status === "streaming";
  const refs = streaming ? STREAMING_REFS : new Set(citations.map((c) => c.ref));
  const selected = selectedId === message.id;

  return (
    <article className="flex gap-3 animate-fade-up">
      <LogoMark className="mt-0.5 h-7 w-7 shrink-0" />
      <div
        className={cn(
          "glass min-w-0 flex-1 rounded-2xl rounded-tl-md px-4 py-3.5 sm:px-5",
          message.status === "error" && "border-danger-line bg-danger-bg/70"
        )}
      >
        {message.status === "error" ? (
          <div role="alert">
            <p className="flex items-start gap-2 text-body text-danger-fg">
              <AlertTriangle className="mt-1 h-4 w-4 shrink-0" />
              {message.content}
            </p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => onRetry(message.id)}>
              <RotateCw className="h-3.5 w-3.5" /> Try again
            </Button>
          </div>
        ) : streaming && !message.content ? (
          <span className="flex items-center gap-1.5 py-1.5" aria-label="Generating answer">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-2 w-2 animate-pulse-dot rounded-full bg-primary-400"
                style={{ animationDelay: `${i * 0.18}s` }}
              />
            ))}
          </span>
        ) : (
          <Markdown
            text={message.content}
            validRefs={refs}
            onCite={streaming ? undefined : (ref) => onCite(message.id, ref)}
          />
        )}

        {!streaming && citations.length > 0 && (
          <button
            type="button"
            onClick={() => onSelect(message.id)}
            aria-pressed={selected}
            className={cn(
              "mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-caption font-medium transition",
              selected ? "bg-primary-100 text-primary-700" : "text-ink-muted hover:bg-white/60 hover:text-ink-strong"
            )}
          >
            <BookOpenText className="h-3.5 w-3.5" />
            {citations.length} {citations.length === 1 ? "source" : "sources"}
          </button>
        )}
      </div>
    </article>
  );
}

function EmptyState({
  hasDocuments,
  onAsk,
  onUploadClick,
}: {
  hasDocuments: boolean;
  onAsk: (q: string) => void;
  onUploadClick: () => void;
}) {
  return (
    <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center text-center animate-fade-in">
      <span className="neu mb-5 flex h-14 w-14 items-center justify-center rounded-2xl">
        <LogoMark className="h-9 w-9" />
      </span>
      {hasDocuments ? (
        <>
          <h2 className="text-xl font-semibold">What would you like to know?</h2>
          <p className="mt-2 text-body text-ink-muted">
            Ask in plain language. Every answer links to the passages it came from.
          </p>
          <div className="mt-6 flex w-full flex-col gap-2.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onAsk(s)}
                className="neu-sm rounded-xl px-4 py-2.5 text-left text-secondary text-ink-strong transition hover:text-primary-700 active:shadow-neu-inset"
              >
                {s}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h2 className="text-xl font-semibold">Add a document to begin</h2>
          <p className="mt-2 text-body text-ink-muted">
            Upload a PDF, Word document or text file, then ask anything about it.
          </p>
          <Button size="lg" className="mt-6" onClick={onUploadClick}>
            <FileUp className="h-4 w-4" /> Upload a document
          </Button>
        </>
      )}
    </div>
  );
}

function Composer({
  disabled,
  isAnswering,
  onSubmit,
  onStop,
}: {
  disabled: boolean;
  isAnswering: boolean;
  onSubmit: (q: string) => void;
  onStop: () => void;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  // Auto-grow up to ~6 lines.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const submit = () => {
    const q = value.trim();
    if (!q || disabled || isAnswering) return;
    onSubmit(q);
    setValue("");
  };

  return (
    <div className="px-4 pb-4 sm:px-8 sm:pb-5">
      <form
        className="neu-inset mx-auto flex max-w-3xl items-end gap-2 rounded-2xl p-2 pl-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="question" className="sr-only">
          Ask a question about your documents
        </label>
        <textarea
          id="question"
          ref={ref}
          rows={1}
          value={value}
          maxLength={LIMITS.questionChars}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={disabled ? "Upload a document to ask questions" : "Ask about your documents…"}
          className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-body text-ink-strong placeholder:text-ink-muted focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 disabled:cursor-not-allowed"
        />
        {isAnswering ? (
          <Button variant="secondary" size="icon" onClick={onStop} aria-label="Stop generating">
            <Square className="h-3.5 w-3.5 fill-current" />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={disabled || !value.trim()} aria-label="Send question">
            <ArrowUp className="h-4 w-4" />
          </Button>
        )}
      </form>
      <p className="mx-auto mt-2 max-w-3xl text-center text-caption text-ink-muted">
        Enter to send · Shift + Enter for a new line · Answers can be wrong, so check the sources.
      </p>
    </div>
  );
}
