"use client";

import { useMemo, useRef, useState } from "react";
import { BookOpenText, ChevronDown, Files, Loader2 } from "lucide-react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { AVAILABLE_MODELS } from "@/lib/models";
import { ACCEPTED_EXTENSIONS } from "@/lib/documentProcessor";
import { Logo } from "@/components/brand/Logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { ChatPanel } from "./ChatPanel";
import { DocumentPanel } from "./DocumentPanel";
import { SourcesPanel } from "./SourcesPanel";

export function WorkspaceShell() {
  const ws = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [highlightRef, setHighlightRef] = useState<number | null>(null);
  const [drawer, setDrawer] = useState<"docs" | "sources" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Sources follow the selected answer, defaulting to the latest one with sources.
  const { citations, question } = useMemo(() => {
    const answers = ws.messages.filter((m) => m.role === "assistant" && m.status === "done");
    const chosen =
      answers.find((m) => m.id === selectedId) ??
      [...answers].reverse().find((m) => (m.citations?.length ?? 0) > 0);
    if (!chosen) return { citations: [], question: undefined };
    const idx = ws.messages.findIndex((m) => m.id === chosen.id);
    return { citations: chosen.citations ?? [], question: ws.messages[idx - 1]?.content };
  }, [ws.messages, selectedId]);

  const activeSelectedId = useMemo(() => {
    const answers = ws.messages.filter((m) => m.role === "assistant" && (m.citations?.length ?? 0) > 0);
    return answers.find((m) => m.id === selectedId)?.id ?? answers[answers.length - 1]?.id ?? null;
  }, [ws.messages, selectedId]);

  const openSourcesOnMobile = () => {
    if (window.matchMedia("(max-width: 1279px)").matches) setDrawer("sources");
  };

  const documentPanel = (showHeading = true) => (
    <DocumentPanel
      showHeading={showHeading}
      engine={ws.engine}
      onRetryEngine={ws.retryEngine}
      documents={ws.documents}
      uploads={ws.uploads}
      onAddFiles={ws.addFiles}
      onRemove={ws.removeDocument}
      onReset={() => {
        setSelectedId(null);
        void ws.resetWorkspace();
      }}
    />
  );
  const sourcesPanel = (showHeading = true) => (
    <SourcesPanel
      citations={citations}
      highlightRef={highlightRef}
      forQuestion={question}
      showHeading={showHeading}
    />
  );

  if (!ws.hydrated) {
    return (
      <div className="flex h-dvh items-center justify-center" role="status">
        <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
        <span className="sr-only">Loading workspace</span>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col gap-3 p-3">
      {/* Top bar */}
      <header className="glass flex h-14 shrink-0 items-center gap-2 rounded-2xl px-3 sm:px-4">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setDrawer("docs")}
          aria-label="Open documents"
        >
          <Files className="h-5 w-5" />
        </Button>
        <Logo compact />
        <span className="mx-2 hidden h-5 w-px bg-cream-line sm:block" aria-hidden="true" />
        <span className="hidden text-secondary font-medium text-ink-muted sm:block">Workspace</span>

        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="model" className="sr-only">
            AI model
          </label>
          <div className="relative">
            <select
              id="model"
              value={ws.model}
              onChange={(e) => ws.setModel(e.target.value)}
              disabled={ws.isAnswering}
              className="neu-inset h-9 max-w-[10.5rem] cursor-pointer appearance-none truncate rounded-xl pl-3 pr-8 text-secondary font-medium text-ink-strong disabled:cursor-not-allowed disabled:opacity-60 sm:max-w-none"
            >
              {AVAILABLE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.provider}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="relative xl:hidden"
            onClick={() => setDrawer("sources")}
            aria-label="Open sources"
          >
            <BookOpenText className="h-5 w-5" />
            {citations.length > 0 && (
              <Badge tone="info" className="absolute -right-1 -top-1 px-1.5 py-0">
                {citations.length}
              </Badge>
            )}
          </Button>
        </div>
      </header>

      {/* Three-pane body */}
      <div className="flex min-h-0 flex-1 gap-3">
        <aside className="glass hidden w-72 shrink-0 rounded-3xl lg:block" aria-label="Documents">
          {documentPanel()}
        </aside>

        <main id="main" className="glass min-w-0 flex-1 rounded-3xl">
          <ChatPanel
            messages={ws.messages}
            hasDocuments={ws.documents.length > 0}
            isAnswering={ws.isAnswering}
            selectedId={activeSelectedId}
            onAsk={(q) => {
              setSelectedId(null);
              setHighlightRef(null);
              void ws.ask(q);
            }}
            onStop={ws.stop}
            onRetry={ws.retry}
            onSelect={(id) => {
              setSelectedId(id);
              setHighlightRef(null);
              openSourcesOnMobile();
            }}
            onCite={(id, ref) => {
              setSelectedId(id);
              setHighlightRef(null);
              // Re-trigger the highlight even when the same chip is clicked twice.
              requestAnimationFrame(() => setHighlightRef(ref));
              openSourcesOnMobile();
            }}
            onUploadClick={() => fileInput.current?.click()}
          />
        </main>

        <aside className="glass hidden w-80 shrink-0 rounded-3xl xl:block" aria-label="Sources">
          {sourcesPanel()}
        </aside>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept={ACCEPTED_EXTENSIONS}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          if (e.target.files?.length) ws.addFiles(Array.from(e.target.files));
          e.target.value = "";
          if (window.matchMedia("(max-width: 1023px)").matches) setDrawer("docs");
        }}
      />

      <Drawer open={drawer === "docs"} side="left" title="Documents" onClose={() => setDrawer(null)}>
        {documentPanel(false)}
      </Drawer>
      <Drawer open={drawer === "sources"} side="right" title="Sources" onClose={() => setDrawer(null)}>
        {sourcesPanel(false)}
      </Drawer>
    </div>
  );
}
