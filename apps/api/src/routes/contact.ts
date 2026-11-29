import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { contactMessages } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'

const contactSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  subject: z.string().min(1).max(150),
  message: z.string().min(5).max(2000),
})

export const contactRoute = new Hono()
  .get('/', requireAdmin, async (c) => {
    const messages = await db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt))
    return c.json({ messages })
  })
  .post('/', zValidator('json', contactSchema), async (c) => {
    const data = c.req.valid('json')
    const [saved] = await db.insert(contactMessages).values(data).returning()
    return c.json({ ok: true, id: saved.id }, 201)
  })
  .delete('/:id', requireAdmin, async (c) => {
    const id = Number(c.req.param('id'))
    if (!Number.isInteger(id)) {
      return c.json({ error: 'Invalid message ID' }, 400)
    }
    const [deleted] = await db
      .delete(contactMessages)
      .where(eq(contactMessages.id, id))
      .returning()
    if (!deleted) {
      return c.json({ error: 'Message not found' }, 404)
    }
    return c.json({ ok: true, id: deleted.id })
  })
