import { describe, expect, it } from "vitest";
import { isSummaryQuestion, spreadChunks, summaryContext } from "@/lib/summary";
import { buildCitations } from "@/lib/rag";
import type { DocumentChunk, ScoredChunk } from "@/types";

const chunk = (doc: string, index: number, page = index): DocumentChunk => ({
  id: `${doc}-${index}`,
  text: `${doc} passage ${index}`,
  embedding: [1],
  metadata: { documentId: doc, fileName: `${doc}.pdf`, section: "General", pageNumber: page, chunkIndex: index },
});
const doc = (id: string, n: number) => Array.from({ length: n }, (_, i) => chunk(id, i + 1));
const ids = (list: ScoredChunk[]) => list.map((s) => s.chunk.id);

describe("isSummaryQuestion", () => {
  it.each([
    "can you give summery ?",
    "Give me a summary",
    "summarise this",
    "Summarize the document please",
    "sumary pls",
    "overview of the file",
    "tl;dr",
    "What are the key points?",
    "What is this document about?",
    "what's the pdf about",
    "Describe this report",
  ])("detects %j", (q) => expect(isSummaryQuestion(q)).toBe(true));

  it.each([
    "What is the termination notice period?",
    "Train details please",
    "When does summer vacation start?",
    "Who is the customer support contact?",
    "What is the refund policy about cancellations?",
  ])("leaves %j to similarity search", (q) => expect(isSummaryQuestion(q)).toBe(false));
});

describe("spreadChunks", () => {
  it("covers one document from start to end in reading order", () => {
    const shuffled = [...doc("a", 11)].reverse();
    expect(ids(spreadChunks(shuffled, 6))).toEqual(["a-1", "a-3", "a-5", "a-7", "a-9", "a-11"]);
  });

  it("returns every chunk when there are fewer than asked for", () => {
    expect(ids(spreadChunks(doc("a", 3), 6))).toEqual(["a-1", "a-2", "a-3"]);
  });

  it("shares the budget between documents and gives unused share back", () => {
    const picked = ids(spreadChunks([...doc("a", 10), ...doc("b", 1)], 6));
    expect(picked.filter((id) => id.startsWith("b"))).toEqual(["b-1"]);
    expect(picked.filter((id) => id.startsWith("a"))).toHaveLength(5);
    expect(picked[0]).toBe("a-1");
    expect(picked).toContain("a-10");
  });

  it("marks passages as unranked", () => {
    expect(spreadChunks(doc("a", 2), 2).every((s) => Number.isNaN(s.score))).toBe(true);
  });
});

describe("summaryContext", () => {
  const all = doc("a", 11);

  it("uses spread passages when search found nothing", () => {
    expect(summaryContext([], all, 6)).toHaveLength(6);
  });

  it("puts up to three search hits first, then fills without duplicates", () => {
    const hits = [5, 6, 7, 8].map((i) => ({ chunk: all[i - 1], score: 0.5 }));
    const ctx = ids(summaryContext(hits, all, 6));
    expect(ctx.slice(0, 3)).toEqual(["a-5", "a-6", "a-7"]);
    expect(ctx).toHaveLength(6);
    expect(new Set(ctx).size).toBe(6);
  });

  it("gives summary citations no match percentage", () => {
    const cites = buildCitations("It is a ticket [1].", summaryContext([], all, 6));
    expect(cites[0].relevance).toBeNull();
  });
});
