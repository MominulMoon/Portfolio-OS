import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { getAdminPassword, isAdminRequest, passwordMatches, signAdminToken } from '../lib/auth.js'
import { rateLimit } from '../lib/rate-limit.js'

const loginSchema = z.object({
  password: z.string().min(1).max(200),
})

const LOGIN_ERROR = 'Sorry, that did not work. Please try again.'

export const authRoute = new Hono()
  .post(
    '/login',
    rateLimit({
      windowMs: 5 * 60_000,
      max: 8,
      message: 'Too many login attempts. Try again in a few minutes.',
    }),
    zValidator('json', loginSchema),
    async (c) => {
      const adminPassword = getAdminPassword()
      if (!adminPassword) {
        return c.json({ error: 'ADMIN_PASSWORD is not set in .env' }, 500)
      }
      const { password } = c.req.valid('json')
      if (!passwordMatches(password, adminPassword)) {
        return c.json({ error: LOGIN_ERROR }, 401)
      }
      try {
        const token = await signAdminToken()
        return c.json({ ok: true, role: 'admin' as const, token })
      } catch (err) {
        console.error('Admin login failed:', err instanceof Error ? err.message : err)
        return c.json(
          { error: 'Admin login is not configured on the server (ADMIN_JWT_SECRET).' },
          500,
        )
      }
    },
  )
  .get('/me', async (c) => {
    const isAdmin = await isAdminRequest(c.req.header('Authorization'))
    return c.json({ isAdmin })
  })
