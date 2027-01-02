import { NextRequest, NextResponse } from "next/server";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/rag";
import { parseChatRequest } from "@/lib/validation";
import { createRateLimiter } from "@/lib/server/rateLimit";
import {
  configuredProviders,
  mockStream,
  openStream,
  ProviderError,
  type LlmMessage,
} from "@/lib/server/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;
const limiter = createRateLimiter(
  Number(process.env.RATE_LIMIT_PER_MINUTE) || 12,
  60_000
);

function errorResponse(status: number, code: string, message: string, headers?: HeadersInit) {
  return NextResponse.json({ error: { code, message } }, { status, headers });
}

function clientKey(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "local"
  );
}

/** Only browsers on this site (or explicitly allowed origins) may call the API. */
function isAllowedOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const allowed = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  try {
    const { host } = new URL(origin);
    return host === req.headers.get("host") || allowed.includes(origin);
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return errorResponse(403, "forbidden_origin", "Requests must come from the MyDocReader app.");
  }

  const rate = limiter(clientKey(req));
  if (!rate.allowed) {
    return errorResponse(
      429,
      "rate_limited",
      `Too many questions. Please wait ${rate.retryAfterSeconds}s and try again.`,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  const length = Number(req.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) {
    return errorResponse(413, "payload_too_large", "Request is too large.");
  }

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) {
      return errorResponse(413, "payload_too_large", "Request is too large.");
    }
    raw = JSON.parse(text);
  } catch {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }

  const parsed = parseChatRequest(raw);
  if (!parsed.ok) return errorResponse(400, "invalid_request", parsed.message);
  const { question, passages, history, model } = parsed.value;

  const streamHeaders = (provider: string) => ({
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Provider": provider,
  });

  if (process.env.MOCK_LLM === "1") {
    return new Response(mockStream(passages.length), { headers: streamHeaders("mock") });
  }

  const providers = configuredProviders(model);
  if (providers.length === 0) {
    console.error("[chat] No LLM provider configured");
    return errorResponse(
      503,
      "not_configured",
      "The AI service is not configured. Add OPENROUTER_API_KEY or GROQ_API_KEY."
    );
  }

  const messages: LlmMessage[] = [
    { role: "system", content: buildSystemPrompt() },
    ...history,
    { role: "user", content: buildUserPrompt(question, passages) },
  ];

  let lastError: ProviderError | null = null;
  for (const provider of providers) {
    try {
      const stream = await openStream(provider, messages, req.signal);
      return new Response(stream, { headers: streamHeaders(provider.name) });
    } catch (err) {
      if (req.signal.aborted) return new Response(null, { status: 499 });
      lastError =
        err instanceof ProviderError ? err : new ProviderError(String(err), provider.name, 0, true);
      // Keep going even on 4xx: the next entry may be another model or another
      // provider with its own key, so one bad model id or key is not fatal.
      console.warn(
        `[chat] ${provider.name} (${provider.model}) failed (${lastError.status}): ${lastError.message}`
      );
    }
  }

  const busy = lastError?.status === 429;
  return errorResponse(
    busy ? 503 : 502,
    busy ? "providers_busy" : "upstream_error",
    busy
      ? "The free AI models are busy right now. Try again in a minute or pick another model."
      : "The AI provider could not answer. Try again or pick another model."
  );
}
