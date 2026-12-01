import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { analyticsEvents } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'
import { rateLimit } from '../lib/rate-limit.js'

const eventSchema = z.object({
  eventType: z.string().trim().min(1).max(40),
  target: z.string().trim().min(1).max(80),
})

export const analyticsRoute = new Hono()
  .post(
    '/event',
    rateLimit({ windowMs: 60_000, max: 120 }),
    zValidator('json', eventSchema),
    async (c) => {
      const data = c.req.valid('json')
      try {
        await db.insert(analyticsEvents).values(data)
      } catch {
        // non-blocking analytics
      }
      return c.json({ ok: true }, 201)
    },
  )
  .get('/summary', requireAdmin, async (c) => {
    const byTarget = await db
      .select({
        eventType: analyticsEvents.eventType,
        target: analyticsEvents.target,
        count: sql<number>`count(*)::int`,
      })
      .from(analyticsEvents)
      .groupBy(analyticsEvents.eventType, analyticsEvents.target)

    const totalEvents = byTarget.reduce((sum, row) => sum + row.count, 0)
    return c.json({ totalEvents, breakdown: byTarget })
  })
