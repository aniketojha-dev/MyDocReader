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

## Retrieval quality

Retrieval is measured, not guessed. `npm run eval` runs the app's own chunker, embedding model and ranking over a labelled set: 5 documents (handbook, lease, product manual, research paper, annual report; 45 passages) and 76 questions. 64 questions have a known answer, 31 of them paraphrased so they share few words with the text. The other 12 have no answer in any document. A hit means a passage from the right document containing the labelled evidence phrase. Full output: [eval/RESULTS.md](eval/RESULTS.md).

| Retriever | Hit@1 | Hit@5 | MRR | Paraphrased questions, Hit@5 |
|---|---|---|---|---|
| **Vector search (shipped)** | **85.9%** | **100%** | **0.918** | **100%** |
| BM25 keyword baseline | 60.9% | 84.4% | 0.710 | 74.2% |

What the numbers show:

- **Semantic search earns its place.** On paraphrased questions keyword search finds the answer in the top 5 only 74% of the time; vector search finds it every time. On questions that reuse the document's words, both get 87.9% at rank 1.
- **Smaller chunks rank better.** 500-character chunks lift Hit@1 to 92.2% (4 questions fixed, none broken); 300 is too small (82.8%). The default stays at 900 until a held-out set confirms it, because tuning on the same 64 questions you report on overstates the gain.
- **The relevance threshold can't detect unanswerable questions.** Off-topic questions score 0.17 on average, but in-domain ones with no answer score 0.39, close to real answers at 0.51. The 0.2 cut-off rejects 80% of off-topic questions and only 14% of in-domain ones, so the prompt's "not in the documents" rule does the real work.
- **Caveats.** It's a small set, written for this project; the shipped Hit@1 has a 95% confidence interval of 75–92%. Hit@5 is saturated at 45 passages, so Hit@1 and MRR are the numbers to compare. Add your own documents and questions to `eval/` to make it harder.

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
eval/                retrieval evaluation: corpus/, questions.json, run.ts, RESULTS.md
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
| `npm run eval` | Measure retrieval accuracy and write `eval/RESULTS.md` (downloads the model on first run) |
| `npm run check` | Lint, type-check and test in one go |

CI runs the same checks plus a production build on every push and pull request (`.github/workflows/ci.yml`).

## Deploying

Deploy to Vercel (or any Node host) and set `OPENROUTER_API_KEY`, optionally `GROQ_API_KEY`, and `NEXT_PUBLIC_APP_URL`. All options are documented in `.env.example`.

## Known limitations

- Scanned PDFs need OCR first; the app detects them and says so.
- The rate limit is per server instance. Use a shared store such as Upstash Redis for a strict global limit.
- Free models can be slow or busy at peak times. The app falls back to Groq and lets you switch models.
- Retrieval is pure vector search. BM25 ranks 4 evaluation questions first that vector search does not, so hybrid search and re-ranking are the next step.

---

Built by Aniket Ojha
