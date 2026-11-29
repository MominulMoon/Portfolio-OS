import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { motionPages } from '../db/schema.js'
import { isAdminRequest, requireAdmin } from '../lib/auth.js'

const createPageSchema = z.object({
  title: z.string().min(1).max(160),
  content: z.string(),
  published: z.boolean().default(false),
})

const updatePageSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  content: z.string().optional(),
  published: z.boolean().optional(),
})

export const motionRoute = new Hono()
  .get('/', async (c) => {
    const isAdmin = await isAdminRequest(c.req.header('Authorization'))
    const pages = isAdmin
      ? await db.select().from(motionPages).orderBy(desc(motionPages.updatedAt))
      : await db
          .select()
          .from(motionPages)
          .where(eq(motionPages.published, true))
          .orderBy(desc(motionPages.updatedAt))
    return c.json({ pages })
  })
  .post('/', requireAdmin, zValidator('json', createPageSchema), async (c) => {
    const data = c.req.valid('json')
    const [created] = await db.insert(motionPages).values(data).returning()
    return c.json({ page: created }, 201)
  })
  .put('/:id', requireAdmin, zValidator('json', updatePageSchema), async (c) => {
    const id = Number(c.req.param('id'))
    if (!Number.isInteger(id)) {
      return c.json({ error: 'Invalid page ID' }, 400)
    }
    const data = c.req.valid('json')
    const [updated] = await db
      .update(motionPages)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(motionPages.id, id))
      .returning()
    if (!updated) {
      return c.json({ error: 'Page not found' }, 404)
    }
    return c.json({ page: updated })
  })
  .delete('/:id', requireAdmin, async (c) => {
    const id = Number(c.req.param('id'))
    if (!Number.isInteger(id)) {
      return c.json({ error: 'Invalid page ID' }, 400)
    }
    const [deleted] = await db.delete(motionPages).where(eq(motionPages.id, id)).returning()
    if (!deleted) {
      return c.json({ error: 'Page not found' }, 404)
    }
    return c.json({ ok: true, id: deleted.id })
  })
