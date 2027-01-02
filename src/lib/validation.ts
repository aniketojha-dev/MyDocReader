import type { ChatRequestBody, ContextPassage } from "@/types";
import { isAllowedModel } from "./models";
import { LIMITS } from "./rag";

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const fail = (message: string): Parsed<never> => ({ ok: false, message });

/** Strict validation of untrusted /api/chat input. */
export function parseChatRequest(body: unknown): Parsed<ChatRequestBody> {
  if (!isObject(body)) return fail("Request body must be a JSON object.");
  const { question, passages, history, model } = body;

  if (typeof question !== "string" || !question.trim()) return fail("Question is required.");
  if (question.length > LIMITS.questionChars)
    return fail(`Question must be ${LIMITS.questionChars} characters or fewer.`);

  if (typeof model !== "string" || !isAllowedModel(model)) return fail("Unknown model.");

  if (!Array.isArray(passages) || passages.length === 0)
    return fail("At least one passage is required.");
  if (passages.length > LIMITS.passages) return fail(`At most ${LIMITS.passages} passages are allowed.`);

  const cleanPassages: ContextPassage[] = [];
  for (const p of passages) {
    if (!isObject(p)) return fail("Invalid passage.");
    const { fileName, section, pageNumber, text } = p;
    if (typeof fileName !== "string" || fileName.length > 255) return fail("Invalid passage file name.");
    if (typeof section !== "string" || section.length > 200) return fail("Invalid passage section.");
    if (typeof pageNumber !== "number" || !Number.isInteger(pageNumber) || pageNumber < 0)
      return fail("Invalid passage page number.");
    if (typeof text !== "string" || !text.trim()) return fail("Passage text is required.");
    if (text.length > LIMITS.passageChars) return fail("Passage text is too long.");
    cleanPassages.push({ fileName, section, pageNumber, text });
  }

  const cleanHistory: ChatRequestBody["history"] = [];
  if (history !== undefined) {
    if (!Array.isArray(history)) return fail("History must be an array.");
    for (const h of history.slice(-LIMITS.historyMessages)) {
      if (!isObject(h) || (h.role !== "user" && h.role !== "assistant") || typeof h.content !== "string")
        return fail("Invalid history entry.");
      cleanHistory.push({ role: h.role, content: h.content.slice(0, LIMITS.historyChars) });
    }
  }

  return {
    ok: true,
    value: { question: question.trim(), passages: cleanPassages, history: cleanHistory, model },
  };
}
