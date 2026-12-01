import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { guestbookEntries } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'
import { rateLimit } from '../lib/rate-limit.js'

// `website` is a honeypot: real visitors never see or fill it, bots do.
const createEntrySchema = z.object({
  author: z.string().trim().min(1).max(60),
  role: z.string().trim().min(1).max(60).default('Visitor'),
  message: z.string().trim().min(2).max(400),
  website: z.string().max(500).optional(),
})

export const guestbookRoute = new Hono()
  .get('/', rateLimit({ windowMs: 60_000, max: 120 }), async (c) => {
    const entries = await db
      .select()
      .from(guestbookEntries)
      .orderBy(desc(guestbookEntries.createdAt))
      .limit(50)
    return c.json({ entries })
  })
  .post(
    '/',
    rateLimit({
      windowMs: 10 * 60_000,
      max: 5,
      message: 'You have signed the guestbook a lot recently. Please try again later.',
    }),
    zValidator('json', createEntrySchema),
    async (c) => {
      const { website, ...data } = c.req.valid('json')
      if (website) {
        // Pretend success so bots do not learn which field betrayed them.
        return c.json({ entry: { id: 0, ...data, createdAt: new Date().toISOString() } }, 201)
      }
      const [created] = await db.insert(guestbookEntries).values(data).returning()
      return c.json({ entry: created }, 201)
    },
  )
  .delete('/:id', requireAdmin, async (c) => {
    const id = Number(c.req.param('id'))
    if (!Number.isInteger(id)) {
      return c.json({ error: 'Invalid entry ID' }, 400)
    }
    const [deleted] = await db
      .delete(guestbookEntries)
      .where(eq(guestbookEntries.id, id))
      .returning()
    if (!deleted) {
      return c.json({ error: 'Entry not found' }, 404)
    }
    return c.json({ ok: true, id: deleted.id })
  })
