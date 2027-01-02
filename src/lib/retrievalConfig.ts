import type { DocumentChunk } from "@/types";

/**
 * Retrieval settings shared by the app and the offline evaluation
 * (`npm run eval`), so the numbers in eval/RESULTS.md describe exactly what
 * ships. Change a value here, re-run the eval, and compare.
 */

/** Sentence-embedding model, run in the browser by Transformers.js. */
export const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";
export const EMBEDDING_OPTIONS = { pooling: "mean", normalize: true } as const;

/** Chunk size and overlap, in characters. */
export const CHUNK_MAX_CHARS = 900;
export const CHUNK_OVERLAP_CHARS = 150;

/** Passages retrieved per question. */
export const TOP_K = 5;

/** Passages sent for a whole-document (summary) question; the API accepts up to 6. */
export const SUMMARY_PASSAGES = 6;

/** Passages below this cosine similarity are treated as noise and not sent. */
export const MIN_RELEVANCE = 0.2;

/** The text that is embedded for a chunk: its section heading gives short passages context. */
export function embeddingText(chunk: Pick<DocumentChunk, "text" | "metadata">): string {
  return `${chunk.metadata.section}: ${chunk.text}`;
}
