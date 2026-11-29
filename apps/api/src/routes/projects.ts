import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { desc } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { projects } from '../db/schema.js'

const createProjectSchema = z.object({
  slug: z.string().min(2).max(80),
  title: z.string().min(2).max(120),
  summary: z.string().min(5).max(500),
  techStack: z.array(z.string()).default([]),
  repoUrl: z.string().url().optional(),
  liveUrl: z.string().url().optional(),
  featured: z.boolean().default(false),
})

export const projectsRoute = new Hono()
  .get('/', async (c) => {
    const items = await db.select().from(projects).orderBy(desc(projects.createdAt))
    return c.json({ projects: items })
  })
  .post('/', zValidator('json', createProjectSchema), async (c) => {
    const data = c.req.valid('json')
    const [created] = await db.insert(projects).values(data).returning()
    return c.json({ project: created }, 201)
  })
