import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { guestbookEntries } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'

const createEntrySchema = z.object({
  author: z.string().min(1).max(60),
  role: z.string().min(1).max(60).default('Visitor'),
  message: z.string().min(2).max(400),
})

export const guestbookRoute = new Hono()
  .get('/', async (c) => {
    const entries = await db
      .select()
      .from(guestbookEntries)
      .orderBy(desc(guestbookEntries.createdAt))
      .limit(50)
    return c.json({ entries })
  })
  .post('/', zValidator('json', createEntrySchema), async (c) => {
    const data = c.req.valid('json')
    const [created] = await db.insert(guestbookEntries).values(data).returning()
    return c.json({ entry: created }, 201)
  })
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
