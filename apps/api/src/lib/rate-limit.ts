import { createMiddleware } from 'hono/factory'
import type { Context, MiddlewareHandler } from 'hono'

export interface RateLimitOptions {
  windowMs: number
  max: number | (() => number)
  message?: string
  keyGenerator?: (c: Context) => string
  skip?: (c: Context) => boolean | Promise<boolean>
}

interface Bucket {
  count: number
  windowStart: number
}

// In-memory store: best-effort on serverless (per instance), exact on the Node server.
const buckets = new Map<string, Bucket>()
const SWEEP_INTERVAL_MS = 60_000
const STALE_AFTER_MS = 60 * 60 * 1000
let lastSweep = 0

export function clientIp(c: Context): string {
  const forwarded = c.req.header('x-forwarded-for') ?? c.req.header('x-vercel-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return c.req.header('x-real-ip')?.trim() || c.req.header('cf-connecting-ip')?.trim() || 'unknown'
}

function sweep(now: number): void {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return
  lastSweep = now
  for (const [key, bucket] of buckets) {
    if (now - bucket.windowStart > STALE_AFTER_MS) buckets.delete(key)
  }
}

export function resetRateLimits(): void {
  buckets.clear()
}

/** Fixed-window rate limit per client IP (and route path). Answers 429 + Retry-After when exceeded. */
export function rateLimit({
  windowMs,
  max,
  message = 'Too many requests, please try again later.',
  keyGenerator,
  skip,
}: RateLimitOptions): MiddlewareHandler {
  return createMiddleware(async (c, next) => {
    if (skip && (await skip(c))) {
      await next()
      return
    }

    const limit = typeof max === 'function' ? max() : max
    const path = new URL(c.req.url).pathname
    const key = `${keyGenerator ? keyGenerator(c) : clientIp(c)}:${path}`
    const now = Date.now()

    let bucket = buckets.get(key)
    if (!bucket || now - bucket.windowStart >= windowMs) {
      bucket = { count: 0, windowStart: now }
      buckets.set(key, bucket)
    }

    c.header('X-RateLimit-Limit', String(limit))
    c.header('X-RateLimit-Remaining', String(Math.max(0, limit - bucket.count)))

    if (bucket.count >= limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.windowStart + windowMs - now) / 1000))
      c.header('Retry-After', String(retryAfter))
      c.header('Cache-Control', 'no-store')
      return c.json({ error: message }, 429)
    }

    bucket.count += 1
    sweep(now)
    await next()
  })
}
