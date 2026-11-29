import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { desktopSettings } from '../db/schema.js'
import { requireAdmin } from '../lib/auth.js'

const LAYOUT_KEY = 'desktop_icon_positions'

const layoutSchema = z.object({
  positions: z.record(
    z.string(),
    z.object({
      x: z.number(),
      y: z.number(),
    }),
  ),
})

export const desktopRoute = new Hono()
  .get('/layout', async (c) => {
    const [row] = await db
      .select()
      .from(desktopSettings)
      .where(eq(desktopSettings.key, LAYOUT_KEY))
      .limit(1)

    if (!row) {
      return c.json({ positions: {} as Record<string, { x: number; y: number }> })
    }

    try {
      const positions = JSON.parse(row.value) as Record<string, { x: number; y: number }>
      return c.json({ positions })
    } catch {
      return c.json({ positions: {} as Record<string, { x: number; y: number }> })
    }
  })
  .put('/layout', requireAdmin, zValidator('json', layoutSchema), async (c) => {
    const { positions } = c.req.valid('json')
    const serialized = JSON.stringify(positions)

    const [existing] = await db
      .select()
      .from(desktopSettings)
      .where(eq(desktopSettings.key, LAYOUT_KEY))
      .limit(1)

    if (existing) {
      await db
        .update(desktopSettings)
        .set({ value: serialized, updatedAt: new Date() })
        .where(eq(desktopSettings.id, existing.id))
    } else {
      await db.insert(desktopSettings).values({ key: LAYOUT_KEY, value: serialized })
    }

    return c.json({ ok: true, positions })
  })
