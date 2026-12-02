import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import app from '../app.js'
import { sql } from '../db/index.js'
import { signAdminToken } from './auth.js'
import {
  consumeChatQuota,
  getChatQuota,
  getChatUsageSummary,
  getUsageDay,
  hashChatSubject,
  refundChatQuota,
  resetChatLimiter,
  setEffectiveDailyChatLimit,
  useAutoChatUsageStore,
  useMemoryChatUsageStore,
} from './chat-limiter.js'
import { resetRateLimits } from './rate-limit.js'

const saved = { ...process.env }

beforeAll(() => {
  process.env.ADMIN_PASSWORD = 'correct-horse-battery-staple'
  process.env.ADMIN_JWT_SECRET = 'test-secret-that-is-long-enough-123456'
  useMemoryChatUsageStore()
})

afterAll(async () => {
  useAutoChatUsageStore()
  process.env = { ...saved }
  await sql.end({ timeout: 1 }).catch(() => {})
})

beforeEach(() => {
  resetChatLimiter()
  resetRateLimits()
  delete process.env.CHAT_DAILY_LIMIT
  delete process.env.CHAT_MINUTE_LIMIT
  delete process.env.GEMINI_API_KEY
})

describe('chat-limiter core', () => {
  it('defaults to 6 questions per user per day when unset', async () => {
    const quota = await getChatQuota([hashChatSubject('ip', '203.0.113.99')])
    expect(quota.limit).toBe(6)
    expect(quota.remaining).toBe(6)
  })

  it('computes UTC day key and next UTC midnight reset', () => {
    const day = getUsageDay(new Date('2026-06-15T23:59:30.000Z'))
    expect(day.dateKey).toBe('2026-06-15')
    expect(day.resetsAt).toBe('2026-06-16T00:00:00.000Z')
    expect(day.retryAfterSeconds).toBe(30)
  })

  it('enforces per-user daily quota and isolates different visitors', async () => {
    process.env.CHAT_DAILY_LIMIT = '2'
    const now = new Date('2026-06-15T12:00:00.000Z')
    const alice = [hashChatSubject('ip', '203.0.113.1'), hashChatSubject('vid', 'a'.repeat(32))]
    const bob = [hashChatSubject('ip', '203.0.113.2'), hashChatSubject('vid', 'b'.repeat(32))]

    const first = await consumeChatQuota(alice, { now })
    expect(first.allowed).toBe(true)
    expect(first.quota.used).toBe(1)
    expect(first.quota.remaining).toBe(1)

    const second = await consumeChatQuota(alice, { now })
    expect(second.allowed).toBe(true)
    expect(second.quota.used).toBe(2)
    expect(second.quota.remaining).toBe(0)

    const third = await consumeChatQuota(alice, { now })
    expect(third.allowed).toBe(false)
    expect(third.quota.remaining).toBe(0)
    expect(third.retryAfterSeconds).toBeGreaterThan(0)

    // Bob still has full quota.
    const bobFirst = await consumeChatQuota(bob, { now })
    expect(bobFirst.allowed).toBe(true)
    expect(bobFirst.quota.remaining).toBe(1)
  })

  it('blocks cookie clearing (same IP) and IP switching (same cookie)', async () => {
    process.env.CHAT_DAILY_LIMIT = '1'
    const now = new Date('2026-06-15T12:00:00.000Z')
    const ip1 = hashChatSubject('ip', '203.0.113.10')
    const ip2 = hashChatSubject('ip', '203.0.113.11')
    const vid1 = hashChatSubject('vid', '1'.repeat(32))
    const vid2 = hashChatSubject('vid', '2'.repeat(32))

    expect((await consumeChatQuota([ip1, vid1], { now })).allowed).toBe(true)

    // Incognito: same IP, brand new cookie -> blocked.
    expect((await consumeChatQuota([ip1, vid2], { now })).allowed).toBe(false)

    // VPN/network switch: new IP, same cookie -> blocked.
    expect((await consumeChatQuota([ip2, vid1], { now })).allowed).toBe(false)
  })

  it('resets quota on the next UTC day and refunds failed calls', async () => {
    process.env.CHAT_DAILY_LIMIT = '2'
    const day1 = new Date('2026-06-15T18:00:00.000Z')
    const day2 = new Date('2026-06-16T00:01:00.000Z')
    const user = [hashChatSubject('ip', '198.51.100.5')]

    await consumeChatQuota(user, { now: day1 })
    await consumeChatQuota(user, { now: day1 })
    expect((await getChatQuota(user, { now: day1 })).remaining).toBe(0)

    // Refund one failed call.
    const refunded = await refundChatQuota(user, day1)
    expect(refunded.used).toBe(1)
    expect(refunded.remaining).toBe(1)

    // Next UTC day starts fresh.
    const nextDay = await getChatQuota(user, { now: day2 })
    expect(nextDay.used).toBe(0)
    expect(nextDay.remaining).toBe(2)
  })

  it('grants unlimited access to admins without counting usage', async () => {
    process.env.CHAT_DAILY_LIMIT = '1'
    const now = new Date('2026-06-15T12:00:00.000Z')
    const adminCheck = await consumeChatQuota([], { unlimited: true, now })
    expect(adminCheck.allowed).toBe(true)
    expect(adminCheck.quota.unlimited).toBe(true)

    const summary = await getChatUsageSummary(now)
    expect(summary.todayMessages).toBe(0)
    expect(summary.todayUsers).toBe(0)
  })
})

describe('chat limiter routes', () => {
  it('returns visitor quota on GET /api/chat/limit and sets HttpOnly visitor cookie', async () => {
    process.env.CHAT_DAILY_LIMIT = '12'
    process.env.CHAT_MINUTE_LIMIT = '4'

    const res = await app.request('/api/chat/limit', {
      headers: { 'X-Forwarded-For': '203.0.113.50' },
    })
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toContain('m_visitor=')
    expect(res.headers.get('set-cookie')).toContain('HttpOnly')

    const data = (await res.json()) as {
      quota: { limit: number; used: number; remaining: number; unlimited: boolean }
      minuteLimit: number
    }
    expect(data.quota.limit).toBe(12)
    expect(data.quota.used).toBe(0)
    expect(data.quota.remaining).toBe(12)
    expect(data.quota.unlimited).toBe(false)
    expect(data.minuteLimit).toBe(4)
  })

  it('returns unlimited quota for authenticated admins', async () => {
    const token = await signAdminToken()
    const res = await app.request('/api/chat/limit', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = (await res.json()) as { quota: { unlimited: boolean } }
    expect(data.quota.unlimited).toBe(true)
  })

  it('protects admin stats & limit update endpoints and applies new daily limit', async () => {
    const unauthStats = await app.request('/api/chat/admin/stats')
    expect(unauthStats.status).toBe(401)

    const unauthPut = await app.request('/api/chat/admin/limit', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dailyLimit: 25 }),
    })
    expect(unauthPut.status).toBe(401)

    const token = await signAdminToken()
    const update = await app.request('/api/chat/admin/limit', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dailyLimit: 25 }),
    })
    expect(update.status).toBe(200)
    expect(((await update.json()) as { dailyLimit: number }).dailyLimit).toBe(25)

    const visitorLimit = await app.request('/api/chat/limit', {
      headers: { 'X-Forwarded-For': '203.0.113.51' },
    })
    const body = (await visitorLimit.json()) as { quota: { limit: number } }
    expect(body.quota.limit).toBe(25)
  })

  it('returns 429 with quota payload when daily limit is exhausted', async () => {
    process.env.GEMINI_API_KEY = 'fake-test-key'
    await setEffectiveDailyChatLimit(1)

    const ip = '203.0.113.77'
    // Pre-fill this IP's daily usage to 1/1.
    await consumeChatQuota([hashChatSubject('ip', ip)])

    const res = await app.request('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': ip,
      },
      body: JSON.stringify({ message: 'Hello M' }),
    })

    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).toBeTruthy()
    expect(res.headers.get('x-chat-remaining')).toBe('0')

    const body = (await res.json()) as {
      error: string
      quota: { limit: number; remaining: number }
    }
    expect(body.error).toContain('Daily limit reached')
    expect(body.quota.limit).toBe(1)
    expect(body.quota.remaining).toBe(0)
  })

  it('enforces per-minute burst limit for visitors', async () => {
    process.env.CHAT_MINUTE_LIMIT = '2'
    const ip = '203.0.113.88'
    const reqInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
      body: JSON.stringify({ message: 'hi' }),
    }

    // First 2 pass burst limiter (and return 500 because GEMINI_API_KEY is unset).
    expect((await app.request('/api/chat', reqInit)).status).toBe(500)
    expect((await app.request('/api/chat', reqInit)).status).toBe(500)

    // 3rd within the same minute is blocked by burst rate limit.
    const third = await app.request('/api/chat', reqInit)
    expect(third.status).toBe(429)
    expect(third.headers.get('retry-after')).toBeTruthy()
  })
})
