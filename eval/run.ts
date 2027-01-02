/**
 * Retrieval evaluation: `npm run eval`.
 *
 * Runs the same chunker, embedding model and cosine ranking as the app over a
 * labelled corpus (eval/corpus + eval/questions.json), compares chunking
 * settings and a BM25 keyword baseline, and writes eval/RESULTS.md.
 *
 * The first run downloads the model (~23 MB) into the Transformers.js cache.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env, pipeline, type FeatureExtractionPipeline } from "@xenova/transformers";
import { chunkDocument } from "@/lib/chunker";
import {
  CHUNK_MAX_CHARS,
  CHUNK_OVERLAP_CHARS,
  EMBEDDING_MODEL,
  EMBEDDING_OPTIONS,
  embeddingText,
  MIN_RELEVANCE,
  TOP_K,
} from "@/lib/retrievalConfig";
import { cosineSimilarity } from "@/lib/vectorStore";
import type { DocumentChunk } from "@/types";
import {
  Bm25Index,
  countOccurrences,
  firstHitRank,
  loadCorpus,
  loadQuestions,
  pairedTop1,
  rankIndices,
  summarize,
  type AnswerableQuestion,
  type CorpusDoc,
  type RetrievalMetrics,
  wilsonInterval,
} from "./lib";

const here = path.dirname(fileURLToPath(import.meta.url));
const corpus = loadCorpus(path.join(here, "corpus"));
const questions = loadQuestions(path.join(here, "questions.json"));

// ---------------------------------------------------------------- labels ---
for (const q of questions.answerable) {
  const doc = corpus.find((d) => d.fileName === q.doc);
  if (!doc) throw new Error(`${q.id}: unknown document ${q.doc}`);
  const count = countOccurrences(doc, q.evidence);
  if (count !== 1) throw new Error(`${q.id}: evidence must occur exactly once in ${q.doc}, found ${count}`);
}

// ------------------------------------------------------------- embedding ---
env.allowLocalModels = false;
let extractor: FeatureExtractionPipeline;
const cache = new Map<string, number[]>();
let embedMs = 0;
let embedCount = 0;

async function embed(texts: string[]): Promise<number[][]> {
  const missing = [...new Set(texts.filter((t) => !cache.has(t)))];
  for (let i = 0; i < missing.length; i += 16) {
    const batch = missing.slice(i, i + 16);
    const started = performance.now();
    const output = await extractor(batch, EMBEDDING_OPTIONS);
    embedMs += performance.now() - started;
    embedCount += batch.length;
    const dim = output.dims[output.dims.length - 1];
    const data = output.data as Float32Array;
    batch.forEach((t, j) => cache.set(t, Array.from(data.subarray(j * dim, (j + 1) * dim))));
  }
  return texts.map((t) => cache.get(t)!);
}

// ------------------------------------------------------------ experiment ---
interface Config {
  label: string;
  maxChars: number;
  overlapChars: number;
  sectionPrefix: boolean;
}

interface Ranked {
  q: AnswerableQuestion;
  rank: number | null;
  top: { chunk: DocumentChunk; score: number }[];
}

function chunkCorpus(docs: CorpusDoc[], config: Config): DocumentChunk[] {
  return docs.flatMap((d) =>
    chunkDocument(d.pages, { documentId: d.fileName, fileName: d.fileName }, {
      maxChars: config.maxChars,
      overlapChars: config.overlapChars,
    })
  );
}

async function runVector(config: Config, queryVectors: Map<string, number[]>) {
  const chunks = chunkCorpus(corpus, config);
  const vectors = await embed(chunks.map((c) => (config.sectionPrefix ? embeddingText(c) : c.text)));
  chunks.forEach((c, i) => (c.embedding = vectors[i]));

  const rankAll = (question: string) => {
    const qv = queryVectors.get(question)!;
    const scores = chunks.map((c) => cosineSimilarity(qv, c.embedding));
    return rankIndices(scores).slice(0, TOP_K).map((i) => ({ chunk: chunks[i], score: scores[i] }));
  };

  const ranked: Ranked[] = questions.answerable.map((q) => {
    const top = rankAll(q.question);
    return { q, top, rank: firstHitRank(top.map((t) => t.chunk), q, TOP_K) };
  });
  const unanswerableTop = questions.unanswerable.map((u) => ({ u, score: rankAll(u.question)[0]?.score ?? 0 }));
  return { chunks, ranked, unanswerableTop };
}

function runBm25(config: Config): Ranked[] {
  const chunks = chunkCorpus(corpus, config);
  const index = new Bm25Index(chunks.map((c) => embeddingText(c)));
  return questions.answerable.map((q) => {
    const scores = index.scores(q.question);
    const top = rankIndices(scores).slice(0, TOP_K).map((i) => ({ chunk: chunks[i], score: scores[i] }));
    return { q, top, rank: firstHitRank(top.map((t) => t.chunk), q, TOP_K) };
  });
}

// ---------------------------------------------------------------- report ---
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const metricCells = (m: RetrievalMetrics) => `${pct(m.hitAt1)} | ${pct(m.hitAt3)} | ${pct(m.hitAt5)} | ${m.mrr.toFixed(3)}`;
const byType = (ranked: Ranked[], type: AnswerableQuestion["type"]) =>
  summarize(ranked.filter((r) => r.q.type === type).map((r) => r.rank));

async function main() {
  const loadStarted = performance.now();
  extractor = (await pipeline("feature-extraction", EMBEDDING_MODEL)) as FeatureExtractionPipeline;
  const loadMs = performance.now() - loadStarted;

  const allQuestions = [...questions.answerable.map((q) => q.question), ...questions.unanswerable.map((u) => u.question)];
  const qStarted = performance.now();
  const qVectors = await embed(allQuestions);
  const queryMs = (performance.now() - qStarted) / allQuestions.length;
  const queryVectors = new Map(allQuestions.map((q, i) => [q, qVectors[i]]));

  const shipped: Config = {
    label: `Shipped (${CHUNK_MAX_CHARS} / ${CHUNK_OVERLAP_CHARS}, section prefix)`,
    maxChars: CHUNK_MAX_CHARS,
    overlapChars: CHUNK_OVERLAP_CHARS,
    sectionPrefix: true,
  };
  const sweep: Config[] = [];
  for (const maxChars of [300, 500, 700, 900, 1200]) {
    for (const overlapChars of [0, 150]) {
      sweep.push({ label: `${maxChars} / ${overlapChars}`, maxChars, overlapChars, sectionPrefix: true });
    }
  }
  const noPrefix: Config = { ...shipped, label: "Shipped without section prefix", sectionPrefix: false };

  const base = await runVector(shipped, queryVectors);
  const baseRanks = base.ranked.map((r) => r.rank);
  const baseMetrics = summarize(baseRanks);
  const [ciLow, ciHigh] = wilsonInterval(baseRanks.filter((r) => r === 1).length, baseRanks.length);
  const delta = (ranks: (number | null)[]) => {
    const { fixed, broken } = pairedTop1(baseRanks, ranks);
    return `+${fixed} / −${broken}`;
  };
  const sweepRows: string[] = [];
  for (const config of sweep) {
    const { chunks, ranked } = await runVector(config, queryVectors);
    const m = summarize(ranked.map((r) => r.rank));
    const isShipped = config.maxChars === shipped.maxChars && config.overlapChars === shipped.overlapChars;
    const ranks = ranked.map((r) => r.rank);
    sweepRows.push(`| ${config.label}${isShipped ? " (shipped)" : ""} | ${chunks.length} | ${metricCells(m)} | ${delta(ranks)} |`);
  }
  const noPrefixRun = await runVector(noPrefix, queryVectors);
  const bm25 = runBm25(shipped);

  // Threshold analysis: what MIN_RELEVANCE would keep vs. reject.
  const thresholds = [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5];
  const thresholdRows = thresholds.map((t) => {
    const kept = base.ranked.filter((r) => r.rank !== null && r.top[r.rank - 1].score >= t).length / base.ranked.length;
    const rejected = (kind?: string) => {
      const pool = base.unanswerableTop.filter((x) => !kind || x.u.kind === kind);
      return pool.filter((x) => x.score < t).length / pool.length;
    };
    const mark = t === MIN_RELEVANCE ? " (shipped)" : "";
    return `| ${t.toFixed(2)}${mark} | ${pct(kept)} | ${pct(rejected("in-domain"))} | ${pct(rejected("off-topic"))} |`;
  });
  const meanTop = (scores: number[]) => (scores.reduce((a, c) => a + c, 0) / scores.length).toFixed(3);

  const perDoc = corpus.map((d) => {
    const rows = base.ranked.filter((r) => r.q.doc === d.fileName);
    return `| ${d.fileName} | ${d.pages.length} | ${base.chunks.filter((c) => c.metadata.fileName === d.fileName).length} | ${rows.length} | ${metricCells(summarize(rows.map((r) => r.rank)))} |`;
  });

  const misses = base.ranked
    .filter((r) => r.rank === null || r.rank > 1)
    .map((r) => {
      const top = r.top[0];
      const where = `${top.chunk.metadata.fileName} › ${top.chunk.metadata.section} (${top.score.toFixed(2)})`;
      return `| ${r.q.id} | ${r.q.type} | ${r.q.question} | ${r.rank ?? "miss"} | ${where} |`;
    });

  const totalChars = corpus.reduce((sum, d) => sum + d.pages.reduce((s, p) => s + p.text.length, 0), 0);
  const report = `# Retrieval evaluation results

Generated by \`npm run eval\` on ${new Date().toISOString().slice(0, 10)}. Do not edit by hand.

- **Model:** ${EMBEDDING_MODEL} (mean pooling, normalised), cosine similarity, top ${TOP_K}
- **Corpus:** ${corpus.length} documents, ${totalChars.toLocaleString("en-US")} characters, ${base.chunks.length} passages with the shipped settings
- **Questions:** ${questions.answerable.length} answerable (${questions.answerable.filter((q) => q.type === "lexical").length} lexical, ${questions.answerable.filter((q) => q.type === "paraphrase").length} paraphrased) and ${questions.unanswerable.length} unanswerable
- **Hit:** a retrieved passage from the right document that contains the labelled evidence phrase

## Headline

| Retriever | Hit@1 | Hit@3 | Hit@5 | MRR | Top-1 vs shipped |
|---|---|---|---|---|---|
| **Vector search (shipped)** | ${metricCells(baseMetrics)} | – |
| Vector, no section prefix | ${metricCells(summarize(noPrefixRun.ranked.map((r) => r.rank)))} | ${delta(noPrefixRun.ranked.map((r) => r.rank))} |
| BM25 keyword baseline | ${metricCells(summarize(bm25.map((r) => r.rank)))} | ${delta(bm25.map((r) => r.rank))} |

Shipped Hit@1 95% confidence interval (Wilson): ${pct(ciLow)}–${pct(ciHigh)}. "Top-1 vs shipped" counts questions a retriever gets right at rank 1 that the shipped one misses (+) and the reverse (−).

## By question type

| Retriever | Type | Hit@1 | Hit@3 | Hit@5 | MRR |
|---|---|---|---|---|---|
| Vector (shipped) | lexical | ${metricCells(byType(base.ranked, "lexical"))} |
| Vector (shipped) | paraphrase | ${metricCells(byType(base.ranked, "paraphrase"))} |
| BM25 | lexical | ${metricCells(byType(bm25, "lexical"))} |
| BM25 | paraphrase | ${metricCells(byType(bm25, "paraphrase"))} |

## Chunk size and overlap (characters)

| Max / overlap | Passages | Hit@1 | Hit@3 | Hit@5 | MRR | Top-1 vs shipped |
|---|---|---|---|---|---|---|
${sweepRows.join("\n")}

## By document (shipped settings)

| Document | Pages | Passages | Questions | Hit@1 | Hit@3 | Hit@5 | MRR |
|---|---|---|---|---|---|---|---|
${perDoc.join("\n")}

## Relevance threshold

Mean top-1 similarity: ${meanTop(base.ranked.map((r) => r.top[0].score))} for answerable questions, ${meanTop(base.unanswerableTop.filter((x) => x.u.kind === "in-domain").map((x) => x.score))} for in-domain unanswerable, ${meanTop(base.unanswerableTop.filter((x) => x.u.kind === "off-topic").map((x) => x.score))} for off-topic.

| Threshold | Answerable still hit@5 | In-domain unanswerable rejected | Off-topic rejected |
|---|---|---|---|
${thresholdRows.join("\n")}

## Questions not answered by the top passage (shipped settings)

| ID | Type | Question | Rank of correct passage | Top passage instead |
|---|---|---|---|---|
${misses.join("\n") || "| – | – | None | – | – |"}

## Speed (Node.js on this machine, CPU)

- Model load: ${(loadMs / 1000).toFixed(1)} s (includes download on the first run)
- Embedding: ${(embedMs / Math.max(1, embedCount)).toFixed(1)} ms per text on average, batches of 16
- Question embedding: ${queryMs.toFixed(1)} ms per question
`;

  writeFileSync(path.join(here, "RESULTS.md"), report);
  console.log(report);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
