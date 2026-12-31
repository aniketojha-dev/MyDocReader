/**
 * Pure helpers for the retrieval evaluation: corpus loading, relevance
 * judgement, metrics and a BM25 keyword baseline. Nothing here loads the
 * embedding model, so it is fast enough to unit-test in CI.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { PageText } from "@/lib/chunker";
import type { DocumentChunk } from "@/types";

/** Line that separates pages in a corpus .txt file. */
export const PAGE_BREAK = "<<<page>>>";

export interface CorpusDoc {
  fileName: string;
  pages: PageText[];
}

export interface AnswerableQuestion {
  id: string;
  doc: string;
  question: string;
  /** Exact phrase from the document that answers the question. */
  evidence: string;
  /** "lexical" reuses words from the evidence; "paraphrase" does not. */
  type: "lexical" | "paraphrase";
}

export interface UnanswerableQuestion {
  id: string;
  question: string;
  kind: "in-domain" | "off-topic";
}

export interface QuestionSet {
  answerable: AnswerableQuestion[];
  unanswerable: UnanswerableQuestion[];
}

export function parseDocument(fileName: string, raw: string): CorpusDoc {
  const pages = raw
    .replace(/\r\n/g, "\n")
    .split(new RegExp(`^${PAGE_BREAK}$`, "m"))
    .map((text, i) => ({ pageNumber: i + 1, text: text.trim() }))
    .filter((p) => p.text.length > 0);
  return { fileName, pages };
}

export function loadCorpus(dir: string): CorpusDoc[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".txt"))
    .sort()
    .map((f) => parseDocument(f, readFileSync(path.join(dir, f), "utf8")));
}

export function loadQuestions(file: string): QuestionSet {
  const data = JSON.parse(readFileSync(file, "utf8")) as QuestionSet;
  return { answerable: data.answerable, unanswerable: data.unanswerable };
}

/** Lower-cases and collapses whitespace so line breaks never hide a match. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Counts how often a phrase appears in a document (labels must be unique). */
export function countOccurrences(doc: CorpusDoc, phrase: string): number {
  const haystack = normalize(doc.pages.map((p) => p.text).join("\n"));
  const needle = normalize(phrase);
  let count = 0;
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + 1)) count++;
  return count;
}

/** A chunk is relevant when it comes from the right document and contains the evidence. */
export function isRelevant(chunk: Pick<DocumentChunk, "text" | "metadata">, q: AnswerableQuestion): boolean {
  return chunk.metadata.fileName === q.doc && normalize(chunk.text).includes(normalize(q.evidence));
}

/** 1-based rank of the first relevant chunk within the top k, or null for a miss. */
export function firstHitRank(
  ranked: Pick<DocumentChunk, "text" | "metadata">[],
  q: AnswerableQuestion,
  k = 5
): number | null {
  const index = ranked.slice(0, k).findIndex((c) => isRelevant(c, q));
  return index === -1 ? null : index + 1;
}

export interface RetrievalMetrics {
  n: number;
  hitAt1: number;
  hitAt3: number;
  hitAt5: number;
  /** Mean reciprocal rank within the top 5 (a miss scores 0). */
  mrr: number;
}

export function summarize(ranks: (number | null)[]): RetrievalMetrics {
  const n = ranks.length;
  const share = (k: number) => (n ? ranks.filter((r) => r !== null && r <= k).length / n : 0);
  const mrr = n ? ranks.reduce<number>((sum, r) => sum + (r ? 1 / r : 0), 0) / n : 0;
  return { n, hitAt1: share(1), hitAt3: share(3), hitAt5: share(5), mrr };
}

/** Wilson score 95% confidence interval for a proportion: honest error bars on a small set. */
export function wilsonInterval(successes: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 0];
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return [Math.max(0, centre - margin), Math.min(1, centre + margin)];
}

/** Paired comparison of top-1 hits: questions a variant fixes and breaks relative to a baseline. */
export function pairedTop1(baseline: (number | null)[], variant: (number | null)[]): { fixed: number; broken: number } {
  let fixed = 0;
  let broken = 0;
  baseline.forEach((b, i) => {
    const baseHit = b === 1;
    const variantHit = variant[i] === 1;
    if (variantHit && !baseHit) fixed++;
    if (baseHit && !variantHit) broken++;
  });
  return { fixed, broken };
}

/** Indices of scores sorted from best to worst (stable for ties). */
export function rankIndices(scores: number[]): number[] {
  return scores.map((s, i) => [s, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i);
}

const STOPWORDS = new Set(
  (
    "a an and are as at be but by can do does for from has have how i if in into is it its " +
    "me my of on or our so than that the their them then there these they this to was we " +
    "what when where which who why will with would you your"
  ).split(" ")
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOPWORDS.has(t));
}

/** Okapi BM25: the standard keyword-search ranking, used as a baseline. */
export class Bm25Index {
  private readonly docs: Map<string, number>[];
  private readonly lengths: number[];
  private readonly avgLength: number;
  private readonly docFreq = new Map<string, number>();

  constructor(texts: string[], private readonly k1 = 1.2, private readonly b = 0.75) {
    this.docs = texts.map((text) => {
      const tf = new Map<string, number>();
      for (const token of tokenize(text)) tf.set(token, (tf.get(token) ?? 0) + 1);
      return tf;
    });
    this.lengths = this.docs.map((tf) => [...tf.values()].reduce((a, c) => a + c, 0));
    this.avgLength = this.lengths.reduce((a, c) => a + c, 0) / Math.max(1, this.lengths.length);
    for (const tf of this.docs) for (const token of tf.keys()) this.docFreq.set(token, (this.docFreq.get(token) ?? 0) + 1);
  }

  scores(query: string): number[] {
    const n = this.docs.length;
    const terms = [...new Set(tokenize(query))];
    return this.docs.map((tf, i) => {
      let score = 0;
      for (const term of terms) {
        const f = tf.get(term);
        if (!f) continue;
        const df = this.docFreq.get(term) ?? 0;
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        score += (idf * f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * this.lengths[i]) / this.avgLength));
      }
      return score;
    });
  }
}
