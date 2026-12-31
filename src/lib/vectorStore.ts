import type { DocumentChunk, ScoredChunk } from "@/types";

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new Error("Vectors must have the same length");
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
  return magnitude === 0 ? 0 : dot / magnitude;
}

/** Passages below this similarity are noise for MiniLM and are not sent. */
export const MIN_RELEVANCE = 0.2;

export class InMemoryVectorStore {
  private chunks: DocumentChunk[] = [];

  add(chunks: DocumentChunk[]): void {
    this.chunks.push(...chunks.filter((c) => c.embedding.length > 0));
  }

  replaceAll(chunks: DocumentChunk[]): void {
    this.chunks = chunks.filter((c) => c.embedding.length > 0);
  }

  removeDocument(documentId: string): void {
    this.chunks = this.chunks.filter((c) => c.metadata.documentId !== documentId);
  }

  clear(): void {
    this.chunks = [];
  }

  get size(): number {
    return this.chunks.length;
  }

  search(query: number[], topK = 5, minScore = MIN_RELEVANCE): ScoredChunk[] {
    const scored: ScoredChunk[] = [];
    for (const chunk of this.chunks) {
      const score = cosineSimilarity(query, chunk.embedding);
      if (score >= minScore) scored.push({ chunk, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

export const vectorStore = new InMemoryVectorStore();
