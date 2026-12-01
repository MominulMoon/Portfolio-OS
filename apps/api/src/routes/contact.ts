import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { contactMessages } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'
import { rateLimit } from '../lib/rate-limit.js'

// `website` is a honeypot: real visitors never see or fill it, bots do.
const contactSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email(),
  subject: z.string().trim().min(1).max(150),
  message: z.string().trim().min(5).max(2000),
  website: z.string().max(500).optional(),
})

export const contactRoute = new Hono()
  .get('/', requireAdmin, async (c) => {
    const messages = await db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt))
    return c.json({ messages })
  })
  .post(
    '/',
    rateLimit({
      windowMs: 10 * 60_000,
      max: 5,
      message: 'Too many messages sent recently. Please try again later.',
    }),
    zValidator('json', contactSchema),
    async (c) => {
      const { website, ...data } = c.req.valid('json')
      if (website) {
        return c.json({ ok: true, id: 0 }, 201)
      }
      const [saved] = await db.insert(contactMessages).values(data).returning()
      return c.json({ ok: true, id: saved.id }, 201)
    },
  )
  .delete('/:id', requireAdmin, async (c) => {
    const id = Number(c.req.param('id'))
    if (!Number.isInteger(id)) {
      return c.json({ error: 'Invalid message ID' }, 400)
    }
    const [deleted] = await db.delete(contactMessages).where(eq(contactMessages.id, id)).returning()
    if (!deleted) {
      return c.json({ error: 'Message not found' }, 404)
    }
    return c.json({ ok: true, id: deleted.id })
  })
