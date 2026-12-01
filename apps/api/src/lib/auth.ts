import { createHash, timingSafeEqual } from 'node:crypto'
import { createMiddleware } from 'hono/factory'
import { sign, verify } from 'hono/jwt'

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7

/**
 * The JWT signing secret. There is deliberately no fallback: without it the
 * server must refuse to mint or trust admin tokens rather than sign them with
 * a value that is public in the source code.
 */
export function getJwtSecret(): string {
  const secret = process.env.ADMIN_JWT_SECRET
  if (!secret || secret.length < 16) {
    throw new Error(
      'ADMIN_JWT_SECRET is missing or too short (min 16 chars). Set it in the environment to enable admin access.',
    )
  }
  return secret
}

export function getAdminPassword(): string | undefined {
  return process.env.ADMIN_PASSWORD
}

/** Constant-time password comparison regardless of length differences. */
export function passwordMatches(candidate: string, expected: string): boolean {
  const a = createHash('sha256').update(candidate).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

export async function signAdminToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  return sign({ role: 'admin', iat: now, exp: now + TOKEN_TTL_SECONDS }, getJwtSecret())
}

/** Fail closed: any problem verifying (missing secret, bad signature, expired) means "not admin". */
export async function isAdminRequest(authHeader: string | undefined): Promise<boolean> {
  if (!authHeader?.startsWith('Bearer ')) return false
  const token = authHeader.slice(7).trim()
  if (!token) return false
  try {
    const payload = await verify(token, getJwtSecret(), 'HS256')
    return (
      payload.role === 'admin' &&
      typeof payload.exp === 'number' &&
      payload.exp > Math.floor(Date.now() / 1000)
    )
  } catch {
    return false
  }
}

export const requireAdmin = createMiddleware(async (c, next) => {
  const valid = await isAdminRequest(c.req.header('Authorization'))
  if (!valid) {
    c.header('Cache-Control', 'no-store')
    return c.json({ error: 'Admin authentication required' }, 401)
  }
  await next()
})
