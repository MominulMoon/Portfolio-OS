import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { getAdminPassword, isAdminRequest, signAdminToken } from '../lib/auth.js'

const loginSchema = z.object({
  password: z.string().min(1),
})

export const authRoute = new Hono()
  .post('/login', zValidator('json', loginSchema), async (c) => {
    const adminPassword = getAdminPassword()
    if (!adminPassword) {
      return c.json({ error: 'ADMIN_PASSWORD is not set in .env' }, 500)
    }
    const { password } = c.req.valid('json')
    if (password !== adminPassword) {
      return c.json({ error: 'Sorry, that did not work. Please try again.' }, 401)
    }
    const token = await signAdminToken()
    return c.json({ ok: true, role: 'admin' as const, token })
  })
  .get('/me', async (c) => {
    const isAdmin = await isAdminRequest(c.req.header('Authorization'))
    return c.json({ isAdmin })
  })
