import { describe, expect, it } from "vitest";
import { chunkDocument, isHeading, splitSentences } from "@/lib/chunker";

const doc = { documentId: "doc1", fileName: "test.pdf" };
const sentence = (i: number) => `Sentence number ${i} explains an important detail about the topic.`;
const paragraph = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => sentence(from + i)).join(" ");

describe("chunkDocument", () => {
  it("never drops text (regression: overflowing paragraphs used to be truncated to 100 chars)", () => {
    const text = [paragraph(0, 9), paragraph(100, 9), paragraph(200, 9)].join("\n\n");
    const chunks = chunkDocument([{ pageNumber: 1, text }], doc, { maxChars: 700 });
    const joined = chunks.map((c) => c.text).join(" ");
    for (const n of [0, 8, 100, 108, 200, 208]) {
      expect(joined).toContain(sentence(n));
    }
  });

  it("keeps every chunk within maxChars, including one huge paragraph", () => {
    const chunks = chunkDocument([{ pageNumber: 1, text: paragraph(0, 80) }], doc, { maxChars: 500 });
    expect(chunks.length).toBeGreaterThan(5);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(500);
  });

  it("repeats trailing sentences as overlap between consecutive chunks", () => {
    const text = [paragraph(0, 6), paragraph(50, 6)].join("\n\n");
    const [a, b] = chunkDocument([{ pageNumber: 1, text }], doc, { maxChars: 500, overlapChars: 150 });
    const lastSentenceOfA = splitSentences(a.text).pop()!;
    expect(b.text.startsWith(lastSentenceOfA)).toBe(true);
  });

  it("never crosses page boundaries and records the right page", () => {
    const chunks = chunkDocument(
      [
        { pageNumber: 1, text: "Alpha content on page one." },
        { pageNumber: 2, text: "Beta content on page two." },
      ],
      doc
    );
    expect(chunks.map((c) => c.metadata.pageNumber)).toEqual([1, 2]);
    expect(chunks[1].text).not.toContain("Alpha");
  });

  it("assigns section names from headings", () => {
    const text = "INTRODUCTION\n\nThis is the intro.\n\nPayment Terms\n\nInvoices are due in 30 days.";
    const chunks = chunkDocument([{ pageNumber: 0, text }], doc);
    expect(chunks.map((c) => c.metadata.section)).toEqual(["INTRODUCTION", "Payment Terms"]);
    expect(chunks.map((c) => c.metadata.chunkIndex)).toEqual([1, 2]);
  });

  it("returns no chunks for empty input", () => {
    expect(chunkDocument([{ pageNumber: 1, text: "   \n\n " }], doc)).toEqual([]);
  });
});

describe("isHeading", () => {
  it.each(["INTRODUCTION", "Payment Terms", "2.1 Scope of Work", "IV. Liability"])("detects %s", (h) =>
    expect(isHeading(h)).toBe(true)
  );
  it.each(["This is a normal sentence.", "the lowercase start", "Ends with colon:", "42"])("rejects %s", (t) =>
    expect(isHeading(t)).toBe(false)
  );
});
