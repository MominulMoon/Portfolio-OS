import { createHash, randomBytes } from 'node:crypto'
import { and, eq, inArray, like, sql } from 'drizzle-orm'
import type { Context } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { db } from '../db/index.js'
import { chatUsage, desktopSettings } from '../db/schema.js'
import { clientIp } from './rate-limit.js'

export const DEFAULT_DAILY_CHAT_LIMIT = 6
export const MIN_DAILY_CHAT_LIMIT = 1
export const MAX_DAILY_CHAT_LIMIT = 500

export const DEFAULT_MINUTE_CHAT_LIMIT = 6
export const MIN_MINUTE_CHAT_LIMIT = 1
export const MAX_MINUTE_CHAT_LIMIT = 120

const DAILY_LIMIT_SETTING_KEY = 'chat_daily_limit'
const VISITOR_COOKIE_NAME = 'm_visitor'
const VISITOR_ID_PATTERN = /^[a-f0-9]{32}$/
const SETTING_CACHE_TTL_MS = 30_000

export interface ChatQuota {
  limit: number
  used: number
  remaining: number
  resetsAt: string
  unlimited: boolean
}

export interface ChatLimitCheck {
  allowed: boolean
  quota: ChatQuota
  retryAfterSeconds: number
}

export interface ChatUsageDay {
  dateKey: string
  resetsAt: string
  retryAfterSeconds: number
}

export interface ChatUsageSummary {
  dailyLimit: number
  minuteLimit: number
  todayMessages: number
  todayUsers: number
  resetsAt: string
}

export interface ChatUsageStore {
  getDailyLimit(): Promise<number | null>
  setDailyLimit(limit: number): Promise<void>
  getMaxCount(subjects: string[], dateKey: string): Promise<number>
  incrementSubjects(subjects: string[], dateKey: string, minNextCount: number): Promise<number>
  decrementSubjects(subjects: string[], dateKey: string): Promise<void>
  getDaySummary(dateKey: string): Promise<{ todayMessages: number; todayUsers: number }>
}

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw) return fallback
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(min, Math.min(max, parsed))
}

export function getEnvDailyChatLimit(): number {
  return parseBoundedInt(
    process.env.CHAT_DAILY_LIMIT,
    DEFAULT_DAILY_CHAT_LIMIT,
    MIN_DAILY_CHAT_LIMIT,
    MAX_DAILY_CHAT_LIMIT,
  )
}

export function getMinuteChatLimit(): number {
  return parseBoundedInt(
    process.env.CHAT_MINUTE_LIMIT,
    DEFAULT_MINUTE_CHAT_LIMIT,
    MIN_MINUTE_CHAT_LIMIT,
    MAX_MINUTE_CHAT_LIMIT,
  )
}

/** UTC calendar day window used for per-user daily quotas. */
export function getUsageDay(now = new Date()): ChatUsageDay {
  const dateKey = now.toISOString().slice(0, 10)
  const nextResetMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  return {
    dateKey,
    resetsAt: new Date(nextResetMs).toISOString(),
    retryAfterSeconds: Math.max(1, Math.ceil((nextResetMs - now.getTime()) / 1000)),
  }
}

export function hashChatSubject(prefix: 'ip' | 'vid', value: string): string {
  const digest = createHash('sha256').update(value).digest('hex')
  return `${prefix}:${digest}`
}

/**
 * Identify a visitor by both hashed IP and an HttpOnly visitor cookie.
 * Checking both stops simple cookie-clearing (Incognito) and mid-session network switches.
 */
export function resolveChatSubjects(c: Context): string[] {
  const ipHash = hashChatSubject('ip', clientIp(c))
  const existing = getCookie(c, VISITOR_COOKIE_NAME)
  const visitorId =
    existing && VISITOR_ID_PATTERN.test(existing) ? existing : randomBytes(16).toString('hex')

  if (existing !== visitorId) {
    let isSecure = false
    try {
      isSecure = new URL(c.req.url).protocol === 'https:'
    } catch {
      isSecure = false
    }
    setCookie(c, VISITOR_COOKIE_NAME, visitorId, {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/api/chat',
      maxAge: 60 * 60 * 24 * 365,
      secure: isSecure,
    })
  }

  return [ipHash, hashChatSubject('vid', visitorId)]
}

function createMemoryChatUsageStore(): ChatUsageStore & { clear: () => void } {
  const counts = new Map<string, number>()
  let limitOverride: number | null = null

  function pruneOldDays(activeDateKey: string): void {
    for (const key of counts.keys()) {
      if (!key.startsWith(`${activeDateKey}:`)) {
        counts.delete(key)
      }
    }
  }

  return {
    clear() {
      counts.clear()
      limitOverride = null
    },
    async getDailyLimit() {
      return limitOverride
    },
    async setDailyLimit(limit: number) {
      limitOverride = limit
    },
    async getMaxCount(subjects: string[], dateKey: string) {
      let max = 0
      for (const subject of subjects) {
        const value = counts.get(`${dateKey}:${subject}`) ?? 0
        if (value > max) max = value
      }
      return max
    },
    async incrementSubjects(subjects: string[], dateKey: string, minNextCount: number) {
      pruneOldDays(dateKey)
      let max = 0
      for (const subject of subjects) {
        const mapKey = `${dateKey}:${subject}`
        const next = Math.max((counts.get(mapKey) ?? 0) + 1, minNextCount)
        counts.set(mapKey, next)
        if (next > max) max = next
      }
      return max
    },
    async decrementSubjects(subjects: string[], dateKey: string) {
      for (const subject of subjects) {
        const mapKey = `${dateKey}:${subject}`
        const current = counts.get(mapKey) ?? 0
        counts.set(mapKey, Math.max(0, current - 1))
      }
    },
    async getDaySummary(dateKey: string) {
      let todayMessages = 0
      let todayUsers = 0
      const prefix = `${dateKey}:ip:`
      for (const [key, value] of counts) {
        if (key.startsWith(prefix) && value > 0) {
          todayMessages += value
          todayUsers += 1
        }
      }
      return { todayMessages, todayUsers }
    },
  }
}

const postgresChatUsageStore: ChatUsageStore = {
  async getDailyLimit() {
    const [row] = await db
      .select()
      .from(desktopSettings)
      .where(eq(desktopSettings.key, DAILY_LIMIT_SETTING_KEY))
      .limit(1)
    if (!row) return null
    const parsed = Number.parseInt(row.value, 10)
    if (!Number.isFinite(parsed)) return null
    return Math.max(MIN_DAILY_CHAT_LIMIT, Math.min(MAX_DAILY_CHAT_LIMIT, parsed))
  },

  async setDailyLimit(limit: number) {
    const serialized = String(limit)
    await db
      .insert(desktopSettings)
      .values({ key: DAILY_LIMIT_SETTING_KEY, value: serialized, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: desktopSettings.key,
        set: { value: serialized, updatedAt: new Date() },
      })
  },

  async getMaxCount(subjects: string[], dateKey: string) {
    if (subjects.length === 0) return 0
    const rows = await db
      .select({ count: chatUsage.count })
      .from(chatUsage)
      .where(and(inArray(chatUsage.subjectHash, subjects), eq(chatUsage.usageDate, dateKey)))
    return rows.reduce((max, row) => Math.max(max, row.count), 0)
  },

  async incrementSubjects(subjects: string[], dateKey: string, minNextCount: number) {
    let max = 0
    const now = new Date()
    for (const subject of subjects) {
      const [row] = await db
        .insert(chatUsage)
        .values({
          subjectHash: subject,
          usageDate: dateKey,
          count: minNextCount,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [chatUsage.subjectHash, chatUsage.usageDate],
          set: {
            count: sql`GREATEST(${chatUsage.count} + 1, ${minNextCount})`,
            updatedAt: now,
          },
        })
        .returning({ count: chatUsage.count })
      if (row && row.count > max) max = row.count
    }
    return max
  },

  async decrementSubjects(subjects: string[], dateKey: string) {
    if (subjects.length === 0) return
    await db
      .update(chatUsage)
      .set({
        count: sql`GREATEST(0, ${chatUsage.count} - 1)`,
        updatedAt: new Date(),
      })
      .where(and(inArray(chatUsage.subjectHash, subjects), eq(chatUsage.usageDate, dateKey)))
  },

  async getDaySummary(dateKey: string) {
    const [row] = await db
      .select({
        todayMessages: sql<number>`COALESCE(SUM(${chatUsage.count}), 0)::int`,
        todayUsers: sql<number>`COUNT(*) FILTER (WHERE ${chatUsage.count} > 0)::int`,
      })
      .from(chatUsage)
      .where(and(eq(chatUsage.usageDate, dateKey), like(chatUsage.subjectHash, 'ip:%')))
    return {
      todayMessages: row?.todayMessages ?? 0,
      todayUsers: row?.todayUsers ?? 0,
    }
  },
}

const memoryStore = createMemoryChatUsageStore()
let storeMode: 'auto' | 'memory' = 'auto'
let cachedSetting: { value: number | null; expiresAt: number } | null = null

async function withStoreFallback<T>(fn: (store: ChatUsageStore) => Promise<T>): Promise<T> {
  if (storeMode === 'memory') {
    return fn(memoryStore)
  }
  try {
    return await fn(postgresChatUsageStore)
  } catch {
    // Database unreachable: keep limiting via in-memory fallback instead of failing open.
    return fn(memoryStore)
  }
}

/** Test helper: use the in-memory store without attempting Postgres connections. */
export function useMemoryChatUsageStore(): void {
  storeMode = 'memory'
}

/** Test helper: restore default Postgres-with-memory-fallback mode. */
export function useAutoChatUsageStore(): void {
  storeMode = 'auto'
}

/** Test helper: clear in-memory usage counts and cached limit settings. */
export function resetChatLimiter(): void {
  memoryStore.clear()
  cachedSetting = null
}

export async function getEffectiveDailyChatLimit(): Promise<number> {
  const now = Date.now()
  if (cachedSetting && cachedSetting.expiresAt > now) {
    return cachedSetting.value ?? getEnvDailyChatLimit()
  }

  const dbLimit = await withStoreFallback((store) => store.getDailyLimit())
  cachedSetting = { value: dbLimit, expiresAt: now + SETTING_CACHE_TTL_MS }
  return dbLimit ?? getEnvDailyChatLimit()
}

export async function setEffectiveDailyChatLimit(limit: number): Promise<number> {
  const clamped = Math.max(MIN_DAILY_CHAT_LIMIT, Math.min(MAX_DAILY_CHAT_LIMIT, Math.round(limit)))
  await withStoreFallback((store) => store.setDailyLimit(clamped))
  cachedSetting = { value: clamped, expiresAt: Date.now() + SETTING_CACHE_TTL_MS }
  return clamped
}

export async function getChatQuota(
  subjects: string[],
  options: { unlimited?: boolean; now?: Date } = {},
): Promise<ChatQuota> {
  const limit = await getEffectiveDailyChatLimit()
  const { dateKey, resetsAt } = getUsageDay(options.now)

  if (options.unlimited) {
    return { limit, used: 0, remaining: limit, resetsAt, unlimited: true }
  }

  const used = await withStoreFallback((store) => store.getMaxCount(subjects, dateKey))
  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
    resetsAt,
    unlimited: false,
  }
}

export async function consumeChatQuota(
  subjects: string[],
  options: { unlimited?: boolean; now?: Date } = {},
): Promise<ChatLimitCheck> {
  const limit = await getEffectiveDailyChatLimit()
  const { dateKey, resetsAt, retryAfterSeconds } = getUsageDay(options.now)

  if (options.unlimited) {
    return {
      allowed: true,
      quota: { limit, used: 0, remaining: limit, resetsAt, unlimited: true },
      retryAfterSeconds: 0,
    }
  }

  const current = await withStoreFallback((store) => store.getMaxCount(subjects, dateKey))
  if (current >= limit) {
    return {
      allowed: false,
      quota: { limit, used: current, remaining: 0, resetsAt, unlimited: false },
      retryAfterSeconds,
    }
  }

  const nextCount = await withStoreFallback((store) =>
    store.incrementSubjects(subjects, dateKey, current + 1),
  )

  if (nextCount > limit) {
    await withStoreFallback((store) => store.decrementSubjects(subjects, dateKey))
    return {
      allowed: false,
      quota: { limit, used: limit, remaining: 0, resetsAt, unlimited: false },
      retryAfterSeconds,
    }
  }

  return {
    allowed: true,
    quota: {
      limit,
      used: nextCount,
      remaining: Math.max(0, limit - nextCount),
      resetsAt,
      unlimited: false,
    },
    retryAfterSeconds: 0,
  }
}

export async function refundChatQuota(subjects: string[], now?: Date): Promise<ChatQuota> {
  const { dateKey } = getUsageDay(now)
  await withStoreFallback((store) => store.decrementSubjects(subjects, dateKey))
  return getChatQuota(subjects, { now })
}

export async function getChatUsageSummary(now?: Date): Promise<ChatUsageSummary> {
  const dailyLimit = await getEffectiveDailyChatLimit()
  const minuteLimit = getMinuteChatLimit()
  const { dateKey, resetsAt } = getUsageDay(now)
  const { todayMessages, todayUsers } = await withStoreFallback((store) =>
    store.getDaySummary(dateKey),
  )
  return {
    dailyLimit,
    minuteLimit,
    todayMessages,
    todayUsers,
    resetsAt,
  }
}
