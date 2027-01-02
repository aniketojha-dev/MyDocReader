import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { parseChatRequest } from "@/lib/validation";
import { createRateLimiter } from "@/lib/server/rateLimit";
import { sseToText } from "@/lib/server/llm";
import { DEFAULT_MODEL } from "@/lib/models";

const validBody = () => ({
  question: "What is the notice period?",
  passages: [{ fileName: "a.pdf", section: "Terms", pageNumber: 2, text: "Notice is 30 days." }],
  history: [{ role: "user", content: "hi" }],
  model: DEFAULT_MODEL,
});

describe("parseChatRequest", () => {
  it("accepts a valid body", () => {
    expect(parseChatRequest(validBody()).ok).toBe(true);
  });

  it.each([
    ["missing question", { ...validBody(), question: " " }],
    ["unknown model", { ...validBody(), model: "openai/gpt-4o" }],
    ["no passages", { ...validBody(), passages: [] }],
    ["too many passages", { ...validBody(), passages: Array(7).fill(validBody().passages[0]) }],
    ["bad page number", { ...validBody(), passages: [{ ...validBody().passages[0], pageNumber: -1 }] }],
    ["bad history role", { ...validBody(), history: [{ role: "system", content: "x" }] }],
    ["not an object", "hello"],
  ])("rejects %s", (_, body) => {
    expect(parseChatRequest(body).ok).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and resets after the window", () => {
    let now = 0;
    const check = createRateLimiter(2, 1000, () => now);
    expect(check("ip").allowed).toBe(true);
    expect(check("ip").allowed).toBe(true);
    const blocked = check("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
    expect(check("other").allowed).toBe(true);
    now = 1001;
    expect(check("ip").allowed).toBe(true);
  });
});

describe("sseToText", () => {
  it("extracts content deltas across chunk boundaries", async () => {
    const enc = new TextEncoder();
    const raw = [
      'data: {"choices":[{"delta":{"content":"Hel"}}]}\n',
      'data: {"choices":[{"delta":{"con',
      'tent":"lo"}}]}\n\n: keep-alive\n',
      "data: [DONE]\n",
    ];
    const source = new ReadableStream<Uint8Array>({
      start(c) {
        raw.forEach((r) => c.enqueue(enc.encode(r)));
        c.close();
      },
    });
    const text = await new Response(source.pipeThrough(sseToText())).text();
    expect(text).toBe("Hello");
  });
});

describe("POST /api/chat", () => {
  const env = { ...process.env };
  beforeEach(() => {
    vi.resetModules();
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.MOCK_LLM;
  });
  afterEach(() => {
    process.env = { ...env };
    vi.restoreAllMocks();
  });

  const call = async (body: unknown, headers: Record<string, string> = {}) => {
    const { POST } = await import("@/app/api/chat/route");
    const req = new NextRequest("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", host: "localhost:3000", origin: "http://localhost:3000", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return POST(req);
  };

  it("rejects requests from other origins with 403", async () => {
    const res = await call(validBody(), { origin: "https://evil.example" });
    expect(res.status).toBe(403);
  });

  it("returns 400 for invalid JSON and invalid bodies", async () => {
    expect((await call("{oops")).status).toBe(400);
    const res = await call({ ...validBody(), model: "paid/model" });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_request");
  });

  it("returns 503 when no provider is configured", async () => {
    const res = await call(validBody());
    expect(res.status).toBe(503);
  });

  it("streams the mock answer when MOCK_LLM=1", async () => {
    process.env.MOCK_LLM = "1";
    const res = await call(validBody());
    expect(res.status).toBe(200);
    expect(res.headers.get("x-provider")).toBe("mock");
    expect(await res.text()).toContain("[1]");
  });

  it("falls back to Groq when OpenRouter is rate-limited", async () => {
    process.env.OPENROUTER_API_KEY = "or";
    process.env.GROQ_API_KEY = "gq";
    const sse = 'data: {"choices":[{"delta":{"content":"From Groq [1]"}}]}\n\ndata: [DONE]\n\n';
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(new Response(sse, { status: 200 }));
    const res = await call(validBody());
    expect(res.status).toBe(200);
    expect(res.headers.get("x-provider")).toBe("groq");
    expect(await res.text()).toBe("From Groq [1]");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries with OpenRouter's free router when a chosen model is withdrawn", async () => {
    process.env.OPENROUTER_API_KEY = "or";
    const sse = 'data: {"choices":[{"delta":{"content":"Routed [1]"}}]}\n\ndata: [DONE]\n\n';
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("unavailable for free", { status: 404 }))
      .mockResolvedValueOnce(new Response(sse, { status: 200 }));
    const res = await call({ ...validBody(), model: "google/gemma-4-31b-it:free" });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("Routed [1]");
    const secondBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(secondBody.model).toBe("openrouter/free");
  });

  it("falls back to Groq when the OpenRouter key is rejected", async () => {
    process.env.OPENROUTER_API_KEY = "bad";
    process.env.GROQ_API_KEY = "gq";
    const sse = 'data: {"choices":[{"delta":{"content":"From Groq [1]"}}]}\n\ndata: [DONE]\n\n';
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("invalid key", { status: 401 }))
      .mockResolvedValueOnce(new Response(sse, { status: 200 }));
    const res = await call(validBody());
    expect(res.status).toBe(200);
    expect(res.headers.get("x-provider")).toBe("groq");
  });

  it("returns 503 with a friendly message when every provider is busy", async () => {
    process.env.OPENROUTER_API_KEY = "or";
    process.env.GROQ_API_KEY = "gq";
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("busy", { status: 429 }));
    const res = await call(validBody());
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe("providers_busy");
  });
});
