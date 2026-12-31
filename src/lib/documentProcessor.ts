import type { DocumentKind } from "@/types";
import type { PageText } from "./chunker";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = ".pdf,.docx,.txt";

const MIME_TO_KIND: Record<string, DocumentKind> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
};

/**
 * Detects the document kind from MIME type, falling back to the extension:
 * Windows and some browsers report an empty MIME type for .docx/.txt files.
 */
export function detectKind(file: { name: string; type: string }): DocumentKind | null {
  if (MIME_TO_KIND[file.type]) return MIME_TO_KIND[file.type];
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext === "pdf" || ext === "docx" || ext === "txt") return ext;
  return null;
}

export type FileCheck = { ok: true; kind: DocumentKind } | { ok: false; reason: string };

export function validateFile(file: { name: string; type: string; size: number }): FileCheck {
  const kind = detectKind(file);
  if (!kind) return { ok: false, reason: "Only PDF, DOCX and TXT files are supported." };
  if (file.size === 0) return { ok: false, reason: "This file is empty." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: "Files must be 25 MB or smaller." };
  return { ok: true, kind };
}

export interface ExtractedDocument {
  pages: PageText[];
  pageCount: number;
}

export class ExtractionError extends Error {}

export async function extractDocument(
  file: File,
  kind: DocumentKind,
  onProgress?: (fraction: number) => void
): Promise<ExtractedDocument> {
  const result =
    kind === "pdf"
      ? await extractPdf(file, onProgress)
      : kind === "docx"
        ? await extractDocx(file)
        : await extractTxt(file);

  const hasText = result.pages.some((p) => p.text.trim().length > 0);
  if (!hasText) {
    throw new ExtractionError(
      kind === "pdf"
        ? "No selectable text found. Scanned PDFs need OCR before upload."
        : "No readable text found in this file."
    );
  }
  return result;
}

interface PdfTextItem {
  str: string;
  hasEOL?: boolean;
  transform: number[];
  height: number;
}

async function extractPdf(
  file: File,
  onProgress?: (fraction: number) => void
): Promise<ExtractedDocument> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  } catch (err) {
    const name = (err as Error)?.name;
    throw new ExtractionError(
      name === "PasswordException"
        ? "This PDF is password-protected."
        : "This PDF could not be read. It may be damaged."
    );
  }

  const pages: PageText[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    pages.push({ pageNumber: i, text: rebuildPdfText(content.items as PdfTextItem[]) });
    page.cleanup();
    onProgress?.(i / pdf.numPages);
  }
  const pageCount = pdf.numPages;
  await pdf.destroy();
  return { pages, pageCount };
}

/**
 * pdf.js returns positioned text runs. Rebuild lines from hasEOL / baseline
 * changes and paragraphs from vertical gaps larger than ~1.5 line heights, so
 * the chunker can see headings and paragraph boundaries.
 */
export function rebuildPdfText(items: PdfTextItem[]): string {
  let out = "";
  let lastY: number | null = null;
  let lastHeight = 10;

  for (const item of items) {
    if (!("str" in item)) continue;
    const y = item.transform?.[5] ?? 0;
    const height = item.height || lastHeight;

    if (lastY !== null && Math.abs(lastY - y) > 1) {
      const gap = Math.abs(lastY - y);
      out = out.trimEnd() + (gap > lastHeight * 1.8 ? "\n\n" : "\n");
    } else if (out && !out.endsWith(" ") && !out.endsWith("\n") && item.str && !item.str.startsWith(" ")) {
      out += " ";
    }

    out += item.str;
    if (item.hasEOL) out = out.trimEnd() + "\n";
    lastY = y;
    lastHeight = height;
  }
  // Re-join words hyphenated across a line break.
  return out.replace(/(\w)-\n(\w)/g, "$1$2").replace(/[ \t]+/g, " ").trim();
}

async function extractDocx(file: File): Promise<ExtractedDocument> {
  const mammoth = await import("mammoth");
  try {
    const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return { pages: [{ pageNumber: 0, text: value }], pageCount: 0 };
  } catch {
    throw new ExtractionError("This DOCX file could not be read. It may be damaged.");
  }
}

async function extractTxt(file: File): Promise<ExtractedDocument> {
  const text = (await file.text()).replace(/\r\n?/g, "\n");
  return { pages: [{ pageNumber: 0, text }], pageCount: 0 };
}
