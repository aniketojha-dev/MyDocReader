import type { DocumentChunk, ScoredChunk } from "@/types";

/**
 * Whole-document questions ("give me a summary", "what is this PDF about?")
 * have no topic words, so they match no single passage closely and similarity
 * search would drop every passage. These questions are detected here and
 * answered from passages spread evenly across the documents instead.
 */
const SUMMARY_PATTERNS: RegExp[] = [
  // summary, summarise, summarize, summery, sumary, summarry, summarization...
  /\bsumm?[ae]r+(y|ies|i[sz]e[sd]?|i[sz]ing|i[sz]ation)\b/,
  /\b(overview|gist|synopsis|recap|tl;?dr)\b/,
  /\b(key|main|important) (points|takeaways|ideas|details|highlights)\b/,
  /\bwhat('?s| is| are)\b.*\b(this|the|these|my)\b.*\b(document|doc|file|pdf|paper|report|ticket|contract)s?\b.*\babout\b/,
  /\b(describe|explain|outline|brief me on)\b.*\b(this|the|these|my)\b.*\b(document|doc|file|pdf|paper|report)s?\b/,
];

export function isSummaryQuestion(question: string): boolean {
  const q = question.toLowerCase().replace(/\s+/g, " ").trim();
  return SUMMARY_PATTERNS.some((re) => re.test(q));
}

/** Picks `k` indices from 0..n-1, evenly spaced and always including the first. */
function evenIndices(n: number, k: number): number[] {
  if (k <= 0 || n <= 0) return [];
  if (k >= n) return Array.from({ length: n }, (_, i) => i);
  if (k === 1) return [0];
  // The step is at least 1, so rounded positions never repeat.
  return Array.from({ length: k }, (_, i) => Math.round((i * (n - 1)) / (k - 1)));
}

/**
 * Chooses up to `count` passages covering every document from start to end.
 * The budget is shared fairly between documents (a document with fewer chunks
 * than its share gives the rest back), and each document's picks are evenly
 * spaced in reading order. Returned in document order, then reading order.
 * Scores are NaN because these passages were not ranked against the question.
 */
export function spreadChunks(chunks: DocumentChunk[], count: number): ScoredChunk[] {
  const groups = new Map<string, DocumentChunk[]>();
  for (const c of chunks) {
    const list = groups.get(c.metadata.documentId);
    if (list) list.push(c);
    else groups.set(c.metadata.documentId, [c]);
  }
  const docs = [...groups.values()].map((list) =>
    [...list].sort((a, b) => a.metadata.chunkIndex - b.metadata.chunkIndex)
  );

  const quota = docs.map(() => 0);
  let left = Math.min(count, chunks.length);
  while (left > 0) {
    let gave = false;
    for (let i = 0; i < docs.length && left > 0; i++) {
      if (quota[i] < docs[i].length) {
        quota[i]++;
        left--;
        gave = true;
      }
    }
    if (!gave) break;
  }

  return docs.flatMap((list, i) =>
    evenIndices(list.length, quota[i]).map((idx) => ({ chunk: list[idx], score: Number.NaN }))
  );
}

/**
 * Context for a summary question. A question like "summarise the termination
 * clause" still has topic words, so its best search hits (up to `maxHits`)
 * come first; the rest of the budget is filled with passages spread across
 * the documents, skipping any already chosen.
 */
export function summaryContext(
  hits: ScoredChunk[],
  all: DocumentChunk[],
  count: number,
  maxHits = 3
): ScoredChunk[] {
  const chosen = hits.slice(0, Math.min(maxHits, count));
  const taken = new Set(chosen.map((h) => h.chunk.id));
  const rest = all.filter((c) => !taken.has(c.id));
  return [...chosen, ...spreadChunks(rest, count - chosen.length)];
}
