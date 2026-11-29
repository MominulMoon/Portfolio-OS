import { createMiddleware } from 'hono/factory'
import { sign, verify } from 'hono/jwt'

function getJwtSecret() {
  return process.env.ADMIN_JWT_SECRET ?? 'ubuntu-portfolio-dev-jwt-secret'
}

export function getAdminPassword() {
  return process.env.ADMIN_PASSWORD
}

export async function signAdminToken() {
  const now = Math.floor(Date.now() / 1000)
  return sign(
    {
      role: 'admin',
      iat: now,
      exp: now + 60 * 60 * 24 * 7,
    },
    getJwtSecret(),
  )
}

export async function isAdminRequest(authHeader: string | undefined) {
  if (!authHeader?.startsWith('Bearer ')) return false
  const token = authHeader.slice(7).trim()
  if (!token) return false
  try {
    const payload = await verify(token, getJwtSecret(), 'HS256')
    return payload.role === 'admin'
  } catch {
    return false
  }
}

export const requireAdmin = createMiddleware(async (c, next) => {
  const valid = await isAdminRequest(c.req.header('Authorization'))
  if (!valid) {
    return c.json({ error: 'Admin authentication required' }, 401)
  }
  await next()
})
