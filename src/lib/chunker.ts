import type { DocumentChunk } from "@/types";
import { generateId } from "./utils";
import { CHUNK_MAX_CHARS, CHUNK_OVERLAP_CHARS } from "./retrievalConfig";

export interface PageText {
  /** 1-based page number, or 0 when the format has no pages (DOCX, TXT). */
  pageNumber: number;
  /** Paragraphs separated by blank lines, lines by single newlines. */
  text: string;
}

export interface ChunkOptions {
  /**
   * Target maximum characters per chunk. all-MiniLM-L6-v2 reads at most
   * 256 word-piece tokens (~1,000 characters of English), so chunks stay
   * comfortably below that or the tail would be invisible to the embedder.
   */
  maxChars?: number;
  /** Characters of trailing context repeated at the start of the next chunk. */
  overlapChars?: number;
}

const DEFAULT_SECTION = "General";

/** A line that looks like a heading: short, no sentence ending, title-ish. */
export function isHeading(line: string): boolean {
  const t = line.trim();
  if (t.length < 3 || t.length > 80) return false;
  if (/[.,;:!?]$/.test(t)) return false;
  if (!/[A-Za-z]/.test(t)) return false;
  const words = t.split(/\s+/);
  if (words.length > 10) return false;
  // "1.", "2.3", "IV." numbered headings
  if (/^(\d+(\.\d+)*|[IVXLC]+)[.)]?\s+\S/.test(t)) return true;
  // ALL CAPS
  if (t === t.toUpperCase()) return true;
  // Title Case: most words start upper-case
  const capitalised = words.filter((w) => /^[A-Z]/.test(w)).length;
  return capitalised / words.length >= 0.6 && /^[A-Z]/.test(t);
}

/** Splits text into sentences, keeping the terminating punctuation. */
export function splitSentences(text: string): string[] {
  const matches = text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)\s*/g);
  return (matches ?? [text]).map((s) => s.trim()).filter(Boolean);
}

/** Breaks any piece longer than max into word-boundary slices. */
function hardWrap(piece: string, max: number): string[] {
  if (piece.length <= max) return [piece];
  const out: string[] = [];
  let current = "";
  for (const word of piece.split(/\s+/)) {
    if (current && current.length + word.length + 1 > max) {
      out.push(current);
      current = "";
    }
    // A single "word" longer than max (e.g. a URL) is cut as-is.
    if (word.length > max) {
      for (let i = 0; i < word.length; i += max) out.push(word.slice(i, i + max));
      continue;
    }
    current = current ? `${current} ${word}` : word;
  }
  if (current) out.push(current);
  return out;
}

/** Returns the trailing sentences of text that fit inside budget. */
function tailOverlap(text: string, budget: number): string {
  if (budget <= 0) return "";
  const sentences = splitSentences(text);
  let tail = "";
  for (let i = sentences.length - 1; i >= 0; i--) {
    const candidate = tail ? `${sentences[i]} ${tail}` : sentences[i];
    if (candidate.length > budget) break;
    tail = candidate;
  }
  return tail;
}

interface Block {
  section: string;
  pageNumber: number;
  units: string[];
}

function toBlocks(pages: PageText[], maxChars: number): Block[] {
  const blocks: Block[] = [];
  let section = DEFAULT_SECTION;

  for (const page of pages) {
    let block: Block = { section, pageNumber: page.pageNumber, units: [] };
    const paragraphs = page.text
      .split(/\n\s*\n/)
      .map((p) => p.replace(/[ \t]+/g, " ").trim())
      .filter(Boolean);

    for (const paragraph of paragraphs) {
      const lines = paragraph.split("\n").map((l) => l.trim()).filter(Boolean);
      // A heading starts a new block; the paragraph body (if any) follows it.
      if (isHeading(lines[0])) {
        if (block.units.length) blocks.push(block);
        section = lines[0];
        block = { section, pageNumber: page.pageNumber, units: [] };
        lines.shift();
        if (!lines.length) continue;
      }
      const body = lines.join(" ");
      if (body.length <= maxChars) {
        block.units.push(body);
      } else {
        for (const sentence of splitSentences(body)) {
          block.units.push(...hardWrap(sentence, maxChars));
        }
      }
    }
    if (block.units.length) blocks.push(block);
  }
  return blocks;
}

/**
 * Splits extracted document text into retrieval chunks.
 *
 * - Chunks never cross a page or section boundary, so citations stay exact.
 * - No text is dropped: every paragraph lands in at least one chunk.
 * - Consecutive chunks of a block share up to `overlapChars` of trailing
 *   sentences so an answer that straddles a boundary is still retrievable.
 */
export function chunkDocument(
  pages: PageText[],
  doc: { documentId: string; fileName: string },
  options: ChunkOptions = {}
): DocumentChunk[] {
  const maxChars = options.maxChars ?? CHUNK_MAX_CHARS;
  const overlapChars = Math.min(options.overlapChars ?? CHUNK_OVERLAP_CHARS, Math.floor(maxChars / 3));
  const chunks: DocumentChunk[] = [];

  const push = (text: string, block: Block) => {
    chunks.push({
      id: generateId(),
      text,
      embedding: [],
      metadata: {
        documentId: doc.documentId,
        fileName: doc.fileName,
        section: block.section,
        pageNumber: block.pageNumber,
        chunkIndex: chunks.length + 1,
      },
    });
  };

  for (const block of toBlocks(pages, maxChars)) {
    let current = "";
    let hasNew = false;
    for (const unit of block.units) {
      const joined = current ? `${current}\n\n${unit}` : unit;
      if (joined.length <= maxChars) {
        current = joined;
        hasNew = true;
        continue;
      }
      if (hasNew) push(current, block);
      // Shrink the overlap to whatever still fits next to the new unit.
      const overlap = tailOverlap(current, Math.min(overlapChars, maxChars - unit.length - 2));
      current = overlap ? `${overlap}\n\n${unit}` : unit;
      hasNew = true;
    }
    if (hasNew && current) push(current, block);
  }

  return chunks;
}
