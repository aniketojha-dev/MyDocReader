"use client";

import { useRef, useState } from "react";
import { AlertTriangle, FileText, Loader2, RotateCw, ShieldCheck, Trash2, UploadCloud, X } from "lucide-react";
import type { StoredDocument } from "@/types";
import type { EngineStatus, UploadTask } from "@/hooks/useWorkspace";
import { ACCEPTED_EXTENSIONS } from "@/lib/documentProcessor";
import { cn, formatFileSize, pluralize } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface DocumentPanelProps {
  engine: EngineStatus;
  onRetryEngine: () => void;
  documents: StoredDocument[];
  uploads: UploadTask[];
  onAddFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
  onReset: () => void;
  showHeading?: boolean;
}

const STAGE_LABEL: Record<UploadTask["stage"], string> = {
  queued: "Waiting",
  reading: "Reading text",
  indexing: "Indexing",
  saving: "Saving",
};

export function DocumentPanel({
  engine,
  onRetryEngine,
  documents,
  uploads,
  onAddFiles,
  onRemove,
  onReset,
  showHeading = true,
}: DocumentPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [confirm, setConfirm] = useState<{ type: "remove"; doc: StoredDocument } | { type: "reset" } | null>(null);

  const handleFiles = (list: FileList | null) => {
    if (list?.length) onAddFiles(Array.from(list));
  };

  return (
    <div className="flex h-full flex-col">
      {showHeading && (
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-[15px] font-semibold">Documents</h2>
          {documents.length > 0 && <Badge>{documents.length}</Badge>}
        </div>
      )}

      <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {/* Drop zone */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload documents: PDF, DOCX or TXT, up to 25 MB each"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={cn(
            "neu-inset flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors",
            dragging ? "border-primary-400 bg-primary-50" : "border-transparent hover:border-primary-200"
          )}
        >
          <span className="neu-sm flex h-10 w-10 items-center justify-center rounded-xl text-primary-600">
            <UploadCloud className="h-5 w-5" />
          </span>
          <span className="text-[14px] font-medium text-ink-strong">
            {dragging ? "Drop to upload" : "Drop files or click to browse"}
          </span>
          <span className="text-caption text-ink-muted">PDF, DOCX or TXT · up to 25 MB</span>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_EXTENSIONS}
            multiple
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {/* AI engine status: shown only while it matters */}
        {engine.state === "loading" && (
          <div className="rounded-2xl bg-white/45 p-3" role="status">
            <div className="flex items-center gap-2 text-secondary font-medium text-ink-strong">
              <Loader2 className="h-4 w-4 animate-spin text-primary-500" />
              Preparing AI engine
            </div>
            <p className="mt-1 text-caption text-ink-muted">One-time 23 MB download, then cached.</p>
            <ProgressBar value={engine.progress} label="AI engine download" />
          </div>
        )}
        {engine.state === "error" && (
          <div className="rounded-2xl border border-danger-line bg-danger-bg p-3" role="alert">
            <div className="flex items-start gap-2 text-secondary text-danger-fg">
              <AlertTriangle className="mt-0.5 h-4 w-4" />
              <span>{engine.message}</span>
            </div>
            <Button variant="secondary" size="sm" className="mt-2" onClick={onRetryEngine}>
              <RotateCw className="h-3.5 w-3.5" /> Retry
            </Button>
          </div>
        )}

        {/* In-progress uploads */}
        {uploads.length > 0 && (
          <ul className="space-y-2" aria-label="Uploads in progress">
            {uploads.map((task) => (
              <li key={task.id} className="rounded-2xl bg-white/45 p-3">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary-500" />
                  <span className="min-w-0 flex-1 truncate text-secondary font-medium text-ink-strong">
                    {task.name}
                  </span>
                </div>
                <p className="mt-1 text-caption text-ink-muted">
                  {task.stage === "indexing" && engine.state === "loading"
                    ? "Waiting for AI engine"
                    : `${STAGE_LABEL[task.stage]}${task.stage !== "queued" && task.stage !== "saving" ? ` · ${Math.round(task.progress * 100)}%` : ""}`}
                </p>
                <ProgressBar value={task.stage === "reading" ? task.progress * 0.3 : task.stage === "indexing" ? 0.3 + task.progress * 0.65 : task.stage === "saving" ? 0.98 : 0} label={`${task.name} progress`} />
              </li>
            ))}
          </ul>
        )}

        {/* Document list */}
        {documents.length > 0 ? (
          <ul className="space-y-2.5" aria-label="Your documents">
            {documents.map((doc) => (
              <li key={doc.id} className="neu-sm group flex items-center gap-3 rounded-2xl p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-600">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-secondary font-medium text-ink-strong" title={doc.name}>
                    {doc.name}
                  </p>
                  <p className="text-caption text-ink-muted">
                    {[
                      doc.pageCount > 0 ? pluralize(doc.pageCount, "page") : doc.kind.toUpperCase(),
                      pluralize(doc.chunkCount, "passage"),
                      formatFileSize(doc.size),
                    ].join(" · ")}
                  </p>
                </div>
                <Button
                  variant="danger-ghost"
                  size="icon-sm"
                  aria-label={`Remove ${doc.name}`}
                  onClick={() => setConfirm({ type: "remove", doc })}
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          uploads.length === 0 && (
            <p className="px-1 text-caption text-ink-muted">
              No documents yet. Add one to start asking questions.
            </p>
          )
        )}
      </div>

      <div className="space-y-3 border-t border-white/60 p-4">
        <p className="flex items-start gap-2 text-caption text-ink-muted">
          <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-success-fg" />
          <span>
            Files are processed in your browser and cleared when you close the tab. Only the passages
            needed for an answer are sent to the AI model.
          </span>
        </p>
        {documents.length > 0 && (
          <Button
            variant="danger-ghost"
            size="sm"
            className="w-full"
            onClick={() => setConfirm({ type: "reset" })}
          >
            <Trash2 className="h-4 w-4" /> Clear workspace
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.type === "remove" ? "Remove document?" : "Clear workspace?"}
        description={
          confirm?.type === "remove"
            ? `${confirm.doc.name} will be removed from this workspace. Past answers stay in the conversation.`
            : "All documents and the conversation will be deleted from this browser. This can't be undone."
        }
        confirmLabel={confirm?.type === "remove" ? "Remove" : "Clear all"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.type === "remove") onRemove(confirm.doc.id);
          else if (confirm?.type === "reset") onReset();
          setConfirm(null);
        }}
      />
    </div>
  );
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className="neu-inset mt-2 h-1.5 overflow-hidden rounded-full"
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="brand-gradient h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}
