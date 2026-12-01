import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import app from '../app.js'
import { sql } from '../db/index.js'
import { resetRateLimits } from '../lib/rate-limit.js'

/**
 * Exercises the real Hono app through `app.request()` without a database:
 * every route touched here returns before touching Postgres (middleware,
 * honeypot and validation paths).
 */

const saved = { ...process.env }

beforeAll(() => {
  process.env.ADMIN_PASSWORD = 'correct-horse-battery-staple'
  process.env.ADMIN_JWT_SECRET = 'test-secret-that-is-long-enough-123456'
  process.env.CORS_ORIGIN = 'https://moon.example'
  delete process.env.GEMINI_API_KEY
})

afterAll(async () => {
  process.env = { ...saved }
  await sql.end({ timeout: 1 }).catch(() => {})
})

beforeEach(() => {
  resetRateLimits()
})

const json = (body: unknown, headers: Record<string, string> = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
})

describe('CORS', () => {
  it('does not reflect unknown origins (including on preflight)', async () => {
    const simple = await app.request('/api/auth/me', {
      headers: { Origin: 'https://evil.example' },
    })
    expect(simple.headers.get('access-control-allow-origin')).toBeNull()

    const preflight = await app.request('/api/auth/login', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
    })
    expect(preflight.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('allows the configured origin and loopback dev origins', async () => {
    const configured = await app.request('/api/auth/me', {
      headers: { Origin: 'https://moon.example' },
    })
    expect(configured.headers.get('access-control-allow-origin')).toBe('https://moon.example')
    expect(configured.headers.get('vary')).toBe('Origin')

    const dev = await app.request('/api/auth/me', { headers: { Origin: 'http://localhost:5173' } })
    expect(dev.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')
  })

  it('does not allow *.vercel.app previews unless opted in', async () => {
    const res = await app.request('/api/auth/me', { headers: { Origin: 'https://x.vercel.app' } })
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
  })
})

describe('auth routes', () => {
  it('rejects a wrong password with a generic 401', async () => {
    const res = await app.request('/api/auth/login', json({ password: 'nope' }))
    expect(res.status).toBe(401)
    expect(await res.text()).not.toContain('ADMIN')
  })

  it('issues a token for the right password that verifies on /me and on admin routes', async () => {
    const res = await app.request(
      '/api/auth/login',
      json({ password: 'correct-horse-battery-staple' }),
    )
    expect(res.status).toBe(200)
    const { token } = (await res.json()) as { token: string }

    const me = await app.request('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
    expect(((await me.json()) as { isAdmin: boolean }).isAdmin).toBe(true)

    const adminList = await app.request('/api/contact', {
      headers: { Authorization: `Bearer ${token}` },
    })
    // authenticated: reaches the handler (which needs the database and therefore fails here, but is not a 401)
    expect(adminList.status).not.toBe(401)
  })

  it('returns 401 on admin routes for tampered tokens', async () => {
    const res = await app.request('/api/contact', { headers: { Authorization: 'Bearer x.y.z' } })
    expect(res.status).toBe(401)
  })

  it('reports a clear server error when the JWT secret is not configured', async () => {
    const previous = process.env.ADMIN_JWT_SECRET
    delete process.env.ADMIN_JWT_SECRET
    try {
      const res = await app.request(
        '/api/auth/login',
        json({ password: 'correct-horse-battery-staple' }),
      )
      expect(res.status).toBe(500)
      expect(((await res.json()) as { error: string }).error).toContain('ADMIN_JWT_SECRET')
    } finally {
      process.env.ADMIN_JWT_SECRET = previous
    }
  })
})

describe('rate limiting', () => {
  it('blocks the 9th login attempt from one IP and leaves other IPs alone', async () => {
    let last: Response | undefined
    for (let i = 0; i < 9; i += 1) {
      last = await app.request(
        '/api/auth/login',
        json({ password: 'nope' }, { 'X-Forwarded-For': '203.0.113.9' }),
      )
    }
    expect(last?.status).toBe(429)
    expect(last?.headers.get('retry-after')).toBeTruthy()
    expect(last?.headers.get('x-ratelimit-remaining')).toBe('0')

    const other = await app.request(
      '/api/auth/login',
      json({ password: 'nope' }, { 'X-Forwarded-For': '198.51.100.7' }),
    )
    expect(other.status).toBe(401)
  })

  it('sets rate limit headers on allowed requests', async () => {
    const res = await app.request('/api/auth/login', json({ password: 'nope' }))
    expect(res.headers.get('x-ratelimit-limit')).toBe('8')
  })
})

describe('abuse protection', () => {
  it('fakes success for honeypot submissions and stores nothing', async () => {
    const guest = await app.request(
      '/api/guestbook',
      json({ author: 'Bot', message: 'buy stuff', website: 'http://spam' }),
    )
    expect(guest.status).toBe(201)
    expect(((await guest.json()) as { entry: { id: number } }).entry.id).toBe(0)

    const contact = await app.request(
      '/api/contact',
      json({
        name: 'Bot',
        email: 'b@x.com',
        subject: 's',
        message: 'buy my stuff',
        website: 'http://spam',
      }),
    )
    expect(contact.status).toBe(201)
    expect(((await contact.json()) as { id: number }).id).toBe(0)
  })

  it('returns a clear server error (not a crash) when Gemini is not configured', async () => {
    const res = await app.request('/api/chat', json({ message: 'hi' }))
    expect(res.status).toBe(500)
    expect(((await res.json()) as { error: string }).error).toContain('GEMINI_API_KEY')
  })

  it('validates input before doing anything else', async () => {
    const res = await app.request('/api/guestbook', json({ author: '', message: 'x' }))
    expect(res.status).toBe(400)
  })
})
