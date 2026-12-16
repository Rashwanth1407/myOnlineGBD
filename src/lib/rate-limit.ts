const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 15;
const CLEANUP_THRESHOLD = 500;

interface RateLimitEntry {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

const ipStore = new Map<string, RateLimitEntry>();

/**
 * Sliding-window in-memory rate limiter keyed by client IP.
 * Suitable for per-instance protection on serverless / Node runtimes.
 */
export function checkRateLimit(
  identifier: string,
  maxRequests = DEFAULT_MAX_REQUESTS,
  windowMs = DEFAULT_WINDOW_MS,
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  if (ipStore.size > CLEANUP_THRESHOLD) {
    for (const [key, entry] of ipStore.entries()) {
      const fresh = entry.timestamps.filter((ts) => ts > windowStart);
      if (fresh.length === 0) {
        ipStore.delete(key);
      } else {
        entry.timestamps = fresh;
      }
    }
  }

  const existing = ipStore.get(identifier);
  const recentTimestamps = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (recentTimestamps.length >= maxRequests) {
    const oldestInWindow = recentTimestamps[0] ?? now;
    const retryAfterMs = Math.max(1000, oldestInWindow + windowMs - now);
    ipStore.set(identifier, { timestamps: recentTimestamps });

    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recentTimestamps.push(now);
  ipStore.set(identifier, { timestamps: recentTimestamps });

  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - recentTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    const firstIp = vercelIp.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}
