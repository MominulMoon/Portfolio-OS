import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { profileInfo } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120),
  role: z.string().min(2).max(160),
  location: z.string().min(2).max(160),
  email: z.string().email(),
  phone: z.string().min(3).max(40),
  githubUrl: z.string().url(),
  linkedinUrl: z.string().url(),
  codeforcesUrl: z.string().url(),
  bio: z.array(z.string().min(1)).min(1),
})

export const profileRoute = new Hono()
  .get('/', async (c) => {
    const [row] = await db.select().from(profileInfo).limit(1)
    return c.json({ profile: row ?? null })
  })
  .put('/', requireAdmin, zValidator('json', updateProfileSchema), async (c) => {
    const data = c.req.valid('json')
    const [existing] = await db.select().from(profileInfo).limit(1)

    if (existing) {
      const [updated] = await db
        .update(profileInfo)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(profileInfo.id, existing.id))
        .returning()
      return c.json({ profile: updated })
    }

    const [created] = await db.insert(profileInfo).values(data).returning()
    return c.json({ profile: created }, 201)
  })
