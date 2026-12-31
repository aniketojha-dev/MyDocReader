import type { DocumentChunk, StoredDocument } from "@/types";

/**
 * IndexedDB persistence. Documents survive page refreshes but are wiped when
 * a new browser tab session starts (see `startSession`), so nothing lingers
 * on shared computers.
 */

const DB_NAME = "MyDocReader";
const DB_VERSION = 2;
const DOCS = "documents";
const CHUNKS = "chunks";
const SESSION_FLAG = "mdr_session";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      // v1 stored chunks without document ids; it is safe to drop.
      for (const name of Array.from(db.objectStoreNames)) db.deleteObjectStore(name);
      db.createObjectStore(DOCS, { keyPath: "id" });
      const chunks = db.createObjectStore(CHUNKS, { keyPath: "id" });
      chunks.createIndex("documentId", "metadata.documentId", { unique: false });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}

function result<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Saves a document and all its chunks in one atomic transaction. */
export async function saveDocument(doc: StoredDocument, chunks: DocumentChunk[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([DOCS, CHUNKS], "readwrite");
  tx.objectStore(DOCS).put(doc);
  const store = tx.objectStore(CHUNKS);
  for (const chunk of chunks) store.put(chunk);
  await done(tx);
}

export async function loadAll(): Promise<{ documents: StoredDocument[]; chunks: DocumentChunk[] }> {
  const db = await openDB();
  const tx = db.transaction([DOCS, CHUNKS], "readonly");
  const [documents, chunks] = await Promise.all([
    result(tx.objectStore(DOCS).getAll() as IDBRequest<StoredDocument[]>),
    result(tx.objectStore(CHUNKS).getAll() as IDBRequest<DocumentChunk[]>),
  ]);
  return { documents: documents.sort((a, b) => a.addedAt - b.addedAt), chunks };
}

export async function deleteDocument(documentId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([DOCS, CHUNKS], "readwrite");
  tx.objectStore(DOCS).delete(documentId);
  const index = tx.objectStore(CHUNKS).index("documentId");
  const keys = await result(index.getAllKeys(IDBKeyRange.only(documentId)));
  const chunkStore = tx.objectStore(CHUNKS);
  for (const key of keys) chunkStore.delete(key);
  await done(tx);
}

export async function clearAll(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([DOCS, CHUNKS], "readwrite");
  tx.objectStore(DOCS).clear();
  tx.objectStore(CHUNKS).clear();
  await done(tx);
}

/**
 * Returns true when this tab already had a session (a refresh), false when it
 * is a fresh tab, in which case stored data from earlier tabs is cleared.
 */
export async function startSession(): Promise<boolean> {
  if (sessionStorage.getItem(SESSION_FLAG)) return true;
  await clearAll();
  sessionStorage.setItem(SESSION_FLAG, "1");
  return false;
}
