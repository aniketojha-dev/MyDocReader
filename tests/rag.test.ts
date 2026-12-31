import { describe, expect, it } from "vitest";
import { buildCitations, buildUserPrompt, NOT_FOUND_ANSWER, referencedNumbers } from "@/lib/rag";
import { cosineSimilarity, InMemoryVectorStore } from "@/lib/vectorStore";
import { detectKind, validateFile } from "@/lib/documentProcessor";
import type { DocumentChunk, ScoredChunk } from "@/types";

const chunk = (id: string, embedding: number[], page = 1): DocumentChunk => ({
  id,
  text: `text of ${id}`,
  embedding,
  metadata: { documentId: "d1", fileName: "a.pdf", section: "General", pageNumber: page, chunkIndex: 1 },
});

describe("citations", () => {
  const scored: ScoredChunk[] = [
    { chunk: chunk("c1", [1, 0], 3), score: 0.81 },
    { chunk: chunk("c2", [0, 1], 7), score: 0.55 },
  ];

  it("maps [n] markers to retrieved chunks in order of first use", () => {
    const cites = buildCitations("Fact B [2]. Fact A [1][2].", scored);
    expect(cites.map((c) => [c.ref, c.pageNumber, c.relevance])).toEqual([
      [2, 7, 55],
      [1, 3, 81],
    ]);
  });

  it("ignores references that don't exist (no hallucinated sources)", () => {
    expect(referencedNumbers("See [9] and [0] and [1]", 2)).toEqual([1]);
  });

  it("returns no citations for a not-found answer", () => {
    expect(buildCitations(NOT_FOUND_ANSWER, scored)).toEqual([]);
  });

  it("numbers passages in the prompt and hides page 0", () => {
    const prompt = buildUserPrompt("Q?", [
      { fileName: "a.pdf", section: "Intro", pageNumber: 2, text: "one" },
      { fileName: "b.txt", section: "General", pageNumber: 0, text: "two" },
    ]);
    expect(prompt).toContain("[1] (a.pdf · Intro · page 2)");
    expect(prompt).toContain("[2] (b.txt · General)");
    expect(prompt).toContain("Question: Q?");
  });
});

describe("vector store", () => {
  it("ranks by cosine similarity and filters weak matches", () => {
    const store = new InMemoryVectorStore();
    store.add([chunk("x", [1, 0]), chunk("y", [0.7, 0.7]), chunk("z", [-1, 0]), chunk("empty", [])]);
    expect(store.size).toBe(3);
    const results = store.search([1, 0], 5);
    expect(results.map((r) => r.chunk.id)).toEqual(["x", "y"]);
  });

  it("removes a single document", () => {
    const store = new InMemoryVectorStore();
    store.add([chunk("x", [1, 0])]);
    store.removeDocument("d1");
    expect(store.size).toBe(0);
  });

  it("computes cosine similarity safely for zero vectors", () => {
    expect(cosineSimilarity([0, 0], [1, 0])).toBe(0);
  });
});

describe("file validation", () => {
  it("falls back to the extension when MIME type is missing", () => {
    expect(detectKind({ name: "Report.DOCX", type: "" })).toBe("docx");
    expect(detectKind({ name: "image.png", type: "image/png" })).toBeNull();
  });

  it("rejects empty and oversized files", () => {
    expect(validateFile({ name: "a.txt", type: "text/plain", size: 0 }).ok).toBe(false);
    expect(validateFile({ name: "a.pdf", type: "application/pdf", size: 30 * 1024 * 1024 }).ok).toBe(false);
    expect(validateFile({ name: "a.pdf", type: "application/pdf", size: 1000 })).toEqual({ ok: true, kind: "pdf" });
  });
});
