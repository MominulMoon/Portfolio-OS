import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../db/index.js'
import { contactMessages } from '../db/schema.js'

const contactSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  subject: z.string().min(1).max(150),
  message: z.string().min(5).max(2000),
})

export const contactRoute = new Hono().post('/', zValidator('json', contactSchema), async (c) => {
  const data = c.req.valid('json')
  const [saved] = await db.insert(contactMessages).values(data).returning()
  return c.json({ ok: true, id: saved.id }, 201)
})
