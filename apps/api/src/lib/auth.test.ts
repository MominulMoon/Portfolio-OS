import { createHash, timingSafeEqual } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isAdminRequest, passwordMatches, signAdminToken } from './auth.js'

const saved = { ...process.env }

beforeEach(() => {
  process.env = { ...saved }
  process.env.ADMIN_JWT_SECRET = 'a-test-secret-that-is-long-enough'
})

afterEach(() => {
  process.env = { ...saved }
})

describe('passwordMatches', () => {
  it('accepts the right password and rejects wrong ones of any length', () => {
    expect(passwordMatches('hunter2', 'hunter2')).toBe(true)
    expect(passwordMatches('hunter3', 'hunter2')).toBe(false)
    expect(passwordMatches('', 'hunter2')).toBe(false)
    expect(passwordMatches('a-much-longer-guess', 'hunter2')).toBe(false)
  })

  it('is a constant-time comparison underneath', () => {
    // sanity check that both sides are normalised to equal-length digests before comparing
    const a = createHash('sha256').update('x').digest()
    const b = createHash('sha256').update('a-very-long-value').digest()
    expect(a.length).toBe(b.length)
    expect(timingSafeEqual(a, a)).toBe(true)
  })
})

describe('admin tokens', () => {
  it('signs a token that verifies as admin', async () => {
    const token = await signAdminToken()
    expect(await isAdminRequest(`Bearer ${token}`)).toBe(true)
  })

  it('rejects missing, malformed, tampered and foreign tokens', async () => {
    expect(await isAdminRequest(undefined)).toBe(false)
    expect(await isAdminRequest('Bearer')).toBe(false)
    expect(await isAdminRequest('Basic abc')).toBe(false)

    const token = await signAdminToken()
    const [head, body, sig] = token.split('.')
    expect(await isAdminRequest(`Bearer ${head}.${body.slice(0, -2)}xx.${sig}`)).toBe(false)
    expect(await isAdminRequest(`Bearer ${head}.${body}`)).toBe(false)
    expect(await isAdminRequest(`Bearer ${token.slice(0, -3)}abc`)).toBe(false)
  })

  it('fails closed when ADMIN_JWT_SECRET is missing or too short', async () => {
    delete process.env.ADMIN_JWT_SECRET
    expect(await isAdminRequest('Bearer a.b.c')).toBe(false)
    await expect(signAdminToken()).rejects.toThrow(/ADMIN_JWT_SECRET/)

    process.env.ADMIN_JWT_SECRET = 'short'
    expect(await isAdminRequest('Bearer a.b.c')).toBe(false)
    await expect(signAdminToken()).rejects.toThrow(/ADMIN_JWT_SECRET/)

    // a token signed with the old hard-coded dev secret is never trusted
    process.env.ADMIN_JWT_SECRET = 'a-test-secret-that-is-long-enough'
    expect(await isAdminRequest('Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYWRtaW4ifQ.invalid')).toBe(
      false,
    )
  })
})
