import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { asc, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { projects } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'

const createProjectSchema = z.object({
  slug: z.string().min(2).max(80),
  title: z.string().min(2).max(120),
  summary: z.string().min(5).max(600),
  imageUrl: z.string().max(1_500_000).optional(),
  techStack: z.array(z.string()).default([]),
  repoUrl: z.string().url().optional(),
  liveUrl: z.string().url().optional(),
  featured: z.boolean().default(false),
})

const reorderSchema = z.object({
  orderedIds: z.array(z.number().int().positive()).min(1),
})

export const projectsRoute = new Hono()
  .get('/', async (c) => {
    const items = await db
      .select()
      .from(projects)
      .orderBy(asc(projects.displayOrder), desc(projects.createdAt))
    return c.json({ projects: items })
  })
  .post('/', requireAdmin, zValidator('json', createProjectSchema), async (c) => {
    const data = c.req.valid('json')
    const existing = await db.select({ id: projects.id }).from(projects)
    const [created] = await db
      .insert(projects)
      .values({ ...data, displayOrder: existing.length })
      .returning()
    return c.json({ project: created }, 201)
  })
  .put('/reorder', requireAdmin, zValidator('json', reorderSchema), async (c) => {
    const { orderedIds } = c.req.valid('json')
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx.update(projects).set({ displayOrder: i }).where(eq(projects.id, orderedIds[i]))
      }
    })
    return c.json({ ok: true })
  })
  .delete('/:id', requireAdmin, async (c) => {
    const id = Number(c.req.param('id'))
    if (!Number.isInteger(id)) {
      return c.json({ error: 'Invalid project ID' }, 400)
    }
    const [deleted] = await db.delete(projects).where(eq(projects.id, id)).returning()
    if (!deleted) {
      return c.json({ error: 'Project not found' }, 404)
    }
    return c.json({ ok: true, id: deleted.id })
  })
