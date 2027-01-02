"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpenText, FileText } from "lucide-react";
import type { Citation } from "@/types";
import { cn } from "@/lib/utils";

interface SourcesPanelProps {
  citations: Citation[];
  highlightRef: number | null;
  /** Shown above the list to make clear which answer the sources belong to. */
  forQuestion?: string;
  /** False inside a drawer, which already shows a title. */
  showHeading?: boolean;
}

export function SourcesPanel({ citations, highlightRef, forQuestion, showHeading = true }: SourcesPanelProps) {
  return (
    <div className="flex h-full flex-col">
      <div className={showHeading ? "px-4 pt-4" : "px-4"}>
        {showHeading && <h2 className="text-[15px] font-semibold">Sources</h2>}
        {forQuestion && citations.length > 0 && (
          <p className="mt-0.5 truncate text-caption text-ink-muted" title={forQuestion}>
            For: {forQuestion}
          </p>
        )}
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4">
        {citations.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <span className="neu-sm mb-3 flex h-11 w-11 items-center justify-center rounded-2xl text-ink-muted">
              <BookOpenText className="h-5 w-5" />
            </span>
            <p className="text-secondary text-ink-muted">
              The passages behind each answer appear here, so you can check them.
            </p>
          </div>
        ) : (
          <ol className="space-y-3">
            {citations.map((c) => (
              <CitationCard key={c.ref} citation={c} highlighted={c.ref === highlightRef} />
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function CitationCard({ citation, highlighted }: { citation: Citation; highlighted: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (highlighted) {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      setExpanded(true);
    }
  }, [highlighted]);

  const location = [
    citation.pageNumber > 0 ? `Page ${citation.pageNumber}` : null,
    citation.section !== "General" ? citation.section : null,
  ].filter(Boolean);

  return (
    <li
      ref={ref}
      className={cn(
        "neu-sm rounded-2xl p-3.5 transition-shadow",
        highlighted && "ring-2 ring-accent-400 ring-offset-2 ring-offset-cream"
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-primary-100 px-1 text-caption font-semibold text-primary-700">
          {citation.ref}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-secondary font-medium text-ink-strong" title={citation.fileName}>
            <FileText className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            <span className="truncate">{citation.fileName}</span>
          </p>
          {location.length > 0 && (
            <p className="mt-0.5 truncate text-caption text-ink-muted">{location.join(" · ")}</p>
          )}
        </div>
      </div>

      <blockquote
        className={cn(
          "mt-2.5 border-l-2 border-accent-300 pl-3 text-secondary text-ink",
          !expanded && "line-clamp-3"
        )}
      >
        {citation.excerpt}
      </blockquote>

      <div className="mt-2.5 flex items-center justify-between gap-3">
        {citation.relevance === null ? (
          <span className="text-caption text-ink-muted" title="Picked to cover the whole document for a summary">
            Picked for the summary
          </span>
        ) : (
          <div className="flex flex-1 items-center gap-2" title="How closely this passage matches your question">
            <div className="neu-inset h-1.5 flex-1 overflow-hidden rounded-full">
              <div className="brand-gradient h-full rounded-full" style={{ width: `${citation.relevance}%` }} />
            </div>
            <span className="text-caption text-ink-muted">{citation.relevance}% match</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="rounded-md text-caption font-medium text-primary-700 hover:underline"
          aria-expanded={expanded}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      </div>
    </li>
  );
}
