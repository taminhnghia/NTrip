/**
 * NTrip V5.4 — Sliding-Window Rate Limiter
 * In-memory implementation for single-node/dev/test and warm serverless instances.
 * Pluggable interface allows swapping in Upstash/Redis for strict global limits in multi-region prod.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  hit: (key: string, limit: number, windowMs: number, nowMs?: number) => RateLimitResult;
}

export function createInMemoryRateLimiter(): RateLimitStore {
  const buckets = new Map<string, number[]>();

  return {
    hit(key: string, limit: number, windowMs: number, nowMs = Date.now()): RateLimitResult {
      const safeLimit = Math.max(1, Math.floor(limit));
      const safeWindow = Math.max(1000, Math.floor(windowMs));
      const cutoff = nowMs - safeWindow;
      const existing = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

      if (existing.length >= safeLimit) {
        const oldest = existing[0];
        const resetAtMs = oldest + safeWindow;
        buckets.set(key, existing);
        return {
          allowed: false,
          remaining: 0,
          resetAtMs,
          retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
        };
      }

      existing.push(nowMs);
      buckets.set(key, existing);
      // Opportunistic pruning to bound memory usage
      if (buckets.size > 5000) {
        for (const [k, list] of buckets.entries()) {
          if (list.every((ts) => ts <= cutoff)) buckets.delete(k);
        }
      }

      return {
        allowed: true,
        remaining: safeLimit - existing.length,
        resetAtMs: existing[0] + safeWindow,
        retryAfterSeconds: 0,
      };
    },
  };
}

export const defaultRateLimiter = createInMemoryRateLimiter();
