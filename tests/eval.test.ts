import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  Bm25Index,
  countOccurrences,
  firstHitRank,
  loadCorpus,
  loadQuestions,
  pairedTop1,
  parseDocument,
  rankIndices,
  summarize,
  wilsonInterval,
  type AnswerableQuestion,
} from "../eval/lib";

const root = path.resolve(__dirname, "../eval");
const corpus = loadCorpus(path.join(root, "corpus"));
const questions = loadQuestions(path.join(root, "questions.json"));

const meta = (fileName: string) => ({ documentId: fileName, fileName, section: "S", pageNumber: 1, chunkIndex: 1 });
const q: AnswerableQuestion = { id: "x", doc: "a.txt", question: "?", evidence: "Late fee of 500", type: "lexical" };

describe("evaluation dataset", () => {
  it("has unique ids and a known document for every question", () => {
    const ids = [...questions.answerable, ...questions.unanswerable].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = new Set(corpus.map((d) => d.fileName));
    for (const a of questions.answerable) expect(names.has(a.doc), a.id).toBe(true);
  });

  it("labels each answer with evidence that occurs exactly once in its document", () => {
    for (const a of questions.answerable) {
      const doc = corpus.find((d) => d.fileName === a.doc)!;
      expect(countOccurrences(doc, a.evidence), `${a.id}: ${a.evidence}`).toBe(1);
    }
  });
});

describe("evaluation helpers", () => {
  it("splits pages on the page-break line", () => {
    const doc = parseDocument("a.txt", "one\r\n<<<page>>>\r\ntwo\n<<<page>>>\n");
    expect(doc.pages).toEqual([
      { pageNumber: 1, text: "one" },
      { pageNumber: 2, text: "two" },
    ]);
  });

  it("finds the first relevant passage, ignoring case, whitespace and other documents", () => {
    const ranked = [
      { text: "late fee of 500", metadata: meta("b.txt") },
      { text: "nothing here", metadata: meta("a.txt") },
      { text: "a LATE fee\nof 500 INR", metadata: meta("a.txt") },
    ];
    expect(firstHitRank(ranked, q)).toBe(3);
    expect(firstHitRank(ranked, q, 2)).toBeNull();
  });

  it("computes hit rates and mean reciprocal rank", () => {
    const m = summarize([1, 2, null, 5]);
    expect(m).toMatchObject({ n: 4, hitAt1: 0.25, hitAt3: 0.5, hitAt5: 0.75 });
    expect(m.mrr).toBeCloseTo((1 + 0.5 + 0 + 0.2) / 4);
  });

  it("counts questions fixed and broken between two runs", () => {
    expect(pairedTop1([1, 2, 1, null], [1, 1, 3, 1])).toEqual({ fixed: 2, broken: 1 });
  });

  it("gives a Wilson interval that contains the observed rate", () => {
    const [low, high] = wilsonInterval(55, 64);
    expect(low).toBeLessThan(55 / 64);
    expect(high).toBeGreaterThan(55 / 64);
    expect(wilsonInterval(0, 0)).toEqual([0, 0]);
  });

  it("ranks keyword matches with BM25", () => {
    const index = new Bm25Index(["the rent is due monthly", "pets are allowed", "rent rent deposit"]);
    const order = rankIndices(index.scores("When is rent due?"));
    expect(order[0]).toBe(0);
    expect(index.scores("pets")[1]).toBeGreaterThan(0);
    expect(index.scores("unrelated words")).toEqual([0, 0, 0]);
  });
});
