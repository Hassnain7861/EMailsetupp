import type { Request, Response, NextFunction } from "express";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Clean up expired entries every 5 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key);
  }
}, 5 * 60 * 1000).unref();

/**
 * Check and increment a rate limit counter.
 * Returns true if the request is allowed, false if it should be rejected.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count++;
  return true;
}

/**
 * Express middleware factory for IP-based rate limiting.
 * @param limit  Max requests allowed per window
 * @param windowMs  Window duration in milliseconds
 * @param prefix  Key prefix to namespace separate rate limits
 */
export function rateLimitMiddleware(limit: number, windowMs: number, prefix = "rl") {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const key = `${prefix}:${ip}`;
    if (!checkRateLimit(key, limit, windowMs)) {
      res.status(429).json({ error: "Too many requests. Please try again later." });
      return;
    }
    next();
  };
}
