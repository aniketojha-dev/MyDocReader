import "server-only";
import { AUTO_FREE_MODEL } from "@/lib/models";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface Provider {
  name: "openrouter" | "groq" | "mock";
  url: string;
  apiKey: string;
  model: string;
  headers?: Record<string, string>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly provider: string,
    readonly status: number,
    readonly retryable: boolean
  ) {
    super(message);
  }
}

const FIRST_BYTE_TIMEOUT_MS = 25_000;
const TOTAL_TIMEOUT_MS = 90_000;

/** Status codes for which trying the next provider makes sense. */
export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500 || status === 404;
}

/** Groq's default model; override with GROQ_MODEL. See https://console.groq.com/docs/models */
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";

/**
 * Providers to try, in order: the chosen OpenRouter model, then OpenRouter's
 * free router (in case that model was withdrawn from the free tier), then Groq.
 */
export function configuredProviders(model: string): Provider[] {
  const providers: Provider[] = [];
  if (process.env.OPENROUTER_API_KEY) {
    const openrouter = (id: string): Provider => ({
      name: "openrouter",
      url: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: process.env.OPENROUTER_API_KEY!,
      model: id,
      headers: {
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "MyDocReader",
      },
    });
    providers.push(openrouter(model));
    if (model !== AUTO_FREE_MODEL) providers.push(openrouter(AUTO_FREE_MODEL));
  }
  if (process.env.GROQ_API_KEY) {
    providers.push({
      name: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
    });
  }
  return providers;
}

/**
 * Opens a streaming chat completion. Resolves once the provider has accepted
 * the request (so the caller can still fall back), and returns a stream of
 * plain-text answer deltas.
 */
export async function openStream(
  provider: Provider,
  messages: LlmMessage[],
  clientSignal?: AbortSignal
): Promise<ReadableStream<Uint8Array>> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  clientSignal?.addEventListener("abort", abort, { once: true });
  const firstByte = setTimeout(abort, FIRST_BYTE_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(provider.url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
        ...provider.headers,
      },
      body: JSON.stringify({
        model: provider.model,
        messages,
        stream: true,
        temperature: 0.1,
        max_tokens: 1024,
      }),
    });
  } catch (err) {
    clearTimeout(firstByte);
    clientSignal?.removeEventListener("abort", abort);
    const timedOut = (err as Error)?.name === "AbortError" && !clientSignal?.aborted;
    throw new ProviderError(
      timedOut ? "Provider timed out" : `Network error: ${(err as Error)?.message}`,
      provider.name,
      timedOut ? 408 : 0,
      true
    );
  }
  clearTimeout(firstByte);

  if (!response.ok || !response.body) {
    clientSignal?.removeEventListener("abort", abort);
    const detail = (await response.text().catch(() => "")).slice(0, 300);
    throw new ProviderError(
      `${provider.name} returned ${response.status}: ${detail}`,
      provider.name,
      response.status,
      isRetryableStatus(response.status)
    );
  }

  const total = setTimeout(abort, TOTAL_TIMEOUT_MS);
  const cleanup = () => {
    clearTimeout(total);
    clientSignal?.removeEventListener("abort", abort);
  };
  return response.body.pipeThrough(sseToText(cleanup));
}

/** Converts an OpenAI-compatible SSE stream into plain UTF-8 text deltas. */
export function sseToText(onDone: () => void = () => {}): TransformStream<Uint8Array, Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  const handleLine = (line: string, controller: TransformStreamDefaultController<Uint8Array>) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const data = trimmed.slice(5).trim();
    if (!data || data === "[DONE]") return;
    try {
      const json = JSON.parse(data);
      const delta: unknown = json?.choices?.[0]?.delta?.content;
      if (typeof delta === "string" && delta) controller.enqueue(encoder.encode(delta));
    } catch {
      // Keep-alive comments and partial JSON are ignored.
    }
  };

  return new TransformStream({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) handleLine(line, controller);
    },
    flush(controller) {
      if (buffer) handleLine(buffer, controller);
      onDone();
    },
  });
}

/** Deterministic answer stream for local development and automated tests. */
export function mockStream(passageCount: number): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const refs = passageCount > 1 ? "[1][2]" : "[1]";
  const text =
    `This is a **mock answer** generated without calling an AI provider ${refs}.\n\n` +
    `- Set \`OPENROUTER_API_KEY\` to get real answers [1].\n` +
    `- Citations are mapped to the passages retrieved from your documents.`;
  const parts = text.match(/.{1,12}/gs) ?? [text];
  let i = 0;
  return new ReadableStream({
    async pull(controller) {
      if (i >= parts.length) return controller.close();
      await new Promise((r) => setTimeout(r, 15));
      controller.enqueue(encoder.encode(parts[i++]));
    },
  });
}
