export interface ChunkMetadata {
  documentId: string;
  fileName: string;
  section: string;
  pageNumber: number;
  /** 1-based position of the chunk inside its document. */
  chunkIndex: number;
}

export interface DocumentChunk {
  id: string;
  text: string;
  embedding: number[];
  metadata: ChunkMetadata;
}

export interface StoredDocument {
  id: string;
  name: string;
  kind: DocumentKind;
  size: number;
  pageCount: number;
  chunkCount: number;
  addedAt: number;
}

export type DocumentKind = "pdf" | "docx" | "txt";

export interface Citation {
  /** The [n] number used in the answer text. */
  ref: number;
  documentId: string;
  fileName: string;
  section: string;
  pageNumber: number;
  chunkIndex: number;
  /** Cosine similarity between question and passage, 0–100; null when the passage was picked for a summary rather than ranked. */
  relevance: number | null;
  excerpt: string;
}

export type MessageStatus = "streaming" | "done" | "error";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  status?: MessageStatus;
  timestamp: number;
}

export interface ModelOption {
  id: string;
  name: string;
  provider: string;
}

export interface ScoredChunk {
  chunk: DocumentChunk;
  score: number;
}

/** A passage the client sends to /api/chat as grounding context. */
export interface ContextPassage {
  fileName: string;
  section: string;
  pageNumber: number;
  text: string;
}

export interface ChatRequestBody {
  question: string;
  passages: ContextPassage[];
  history: { role: "user" | "assistant"; content: string }[];
  model: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string };
}
