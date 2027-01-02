/**
 * Fixed-window in-memory rate limiter.
 *
 * Limits are per server instance. On a serverless host each warm instance has
 * its own window, which is enough to stop casual abuse of the free API keys;
 * swap in a shared store (e.g. Upstash Redis) if you need a global limit.
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return function check(key: string): RateLimitResult {
    const t = now();
    // Opportunistic cleanup keeps the map bounded.
    if (hits.size > 5_000) {
      hits.forEach((v, k) => {
        if (v.resetAt <= t) hits.delete(k);
      });
    }
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= t) {
      entry = { count: 0, resetAt: t + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    const allowed = entry.count <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - entry.count),
      retryAfterSeconds: allowed ? 0 : Math.ceil((entry.resetAt - t) / 1000),
    };
  };
}
