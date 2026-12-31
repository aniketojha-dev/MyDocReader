# MyDocReader

Ask questions about your PDF, DOCX and TXT files and get short answers that cite the exact passages they came from.

**Live demo:** https://my-doc-reader-seven.vercel.app

- **Private by design.** Text extraction, chunking, embeddings and search all run in the browser. Only the passages needed for an answer are sent to the AI model.
- **Verifiable answers.** Every claim carries a `[n]` marker linked to the retrieved passage, with its file, page, section and match score. Citations come from the retrieval results, never from text the model writes, so they can't be hallucinated.
- **Fast and smooth.** Embeddings run in a Web Worker and answers stream token by token, so the UI never freezes.

## How it works

```
Browser                                                     Server (/api/chat)
┌───────────────────────────────────────────────────┐      ┌────────────────────────────┐
│ File ─► extract text (pdf.js / mammoth)           │      │ origin check · rate limit   │
│      ─► chunk by page + section, with overlap     │      │ strict input validation     │
│      ─► embed in Web Worker (MiniLM-L6-v2)        │      │ prompt (passages numbered)  │
│      ─► IndexedDB + in-memory vector index        │      │ OpenRouter ──429/5xx──► Groq│
│                                                   │ ───► │ stream plain-text deltas    │
│ Question ─► embed ─► top-5 cosine (≥ 0.2)         │ ◄─── │                             │
│ Answer stream ─► map [n] to retrieved passages    │      └────────────────────────────┘
└───────────────────────────────────────────────────┘
```

| Concern | Decision | Why |
|---|---|---|
| Embeddings | `Xenova/all-MiniLM-L6-v2` in a Web Worker | No vector-DB cost, documents never leave the device, main thread stays responsive |
| Chunking | ≤ 900 chars, sentence-aware overlap, never crosses page or section | MiniLM reads ~256 tokens; exact page citations |
| Storage | IndexedDB, cleared when a new tab session starts | Survives refreshes, nothing lingers on shared machines |
| LLM | Free OpenRouter models, Groq fallback, streamed | Free to run; resilient to rate limits |
| API safety | Same-origin check, per-IP rate limit, size limits, model allow-list | Stops the endpoint being used as a free LLM proxy |

## Project structure

```
src/
  app/               routes: / (landing), /workspace, /privacy, /api/chat, 404, error
  components/
    workspace/       WorkspaceShell, DocumentPanel, ChatPanel, SourcesPanel, Markdown
    ui/              Button, Badge, ConfirmDialog, Drawer, Toaster (design system)
    site/, brand/    marketing header/footer, logo
  hooks/useWorkspace.ts   all client state: uploads, indexing, chat, persistence
  lib/               chunker, documentProcessor, embeddings, vectorStore, storage, rag, validation
  lib/server/        llm providers (streaming + fallback), rate limiter
  workers/           embedding.worker.ts
tests/               Vitest unit and API tests
```

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # add OPENROUTER_API_KEY and/or GROQ_API_KEY
npm run dev                  # http://localhost:3000
```

No API key yet? Set `MOCK_LLM=1` in `.env.local` to stream a canned answer, which is enough to try the whole flow locally.

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest: chunker, retrieval, citations, validation, rate limit, SSE parsing, API route |
| `npm run check` | Lint, type-check and test in one go |

CI runs the same checks plus a production build on every push and pull request (`.github/workflows/ci.yml`).

## Deploying

Deploy to Vercel (or any Node host) and set `OPENROUTER_API_KEY`, optionally `GROQ_API_KEY`, and `NEXT_PUBLIC_APP_URL`. All options are documented in `.env.example`.

## Known limitations

- Scanned PDFs need OCR first; the app detects them and says so.
- The rate limit is per server instance. Use a shared store such as Upstash Redis for a strict global limit.
- Free models can be slow or busy at peak times. The app falls back to Groq and lets you switch models.
- Retrieval is pure vector search. Hybrid keyword + vector search and re-ranking would improve exact-term questions.

---

Built by Aniket Ojha
