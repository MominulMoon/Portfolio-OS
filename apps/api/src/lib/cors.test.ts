import { afterEach, describe, expect, it } from 'vitest'
import { isAllowedOrigin, parseAllowedOrigins } from './cors.js'

const saved = { ...process.env }

afterEach(() => {
  process.env = { ...saved }
})

describe('parseAllowedOrigins', () => {
  it('splits and trims a comma separated list', () => {
    expect(parseAllowedOrigins('https://a.com, https://b.com ,,')).toEqual([
      'https://a.com',
      'https://b.com',
    ])
  })
})

describe('isAllowedOrigin', () => {
  const allowed = ['https://moon.example']

  it('allows requests without an Origin header (same-origin, curl, server-to-server)', () => {
    expect(isAllowedOrigin(undefined, allowed)).toBe(true)
    expect(isAllowedOrigin('', allowed)).toBe(true)
  })

  it('allows explicitly configured origins', () => {
    expect(isAllowedOrigin('https://moon.example', allowed)).toBe(true)
  })

  it('allows loopback dev origins on any port', () => {
    expect(isAllowedOrigin('http://localhost:5173', allowed)).toBe(true)
    expect(isAllowedOrigin('http://127.0.0.1:3000', allowed)).toBe(true)
    expect(isAllowedOrigin('http://[::1]:5173', allowed)).toBe(true)
  })

  it('does not reflect unknown origins back', () => {
    expect(isAllowedOrigin('https://evil.example', allowed)).toBe(false)
    expect(isAllowedOrigin('https://moon.example.evil.com', allowed)).toBe(false)
    expect(isAllowedOrigin('https://localhost.evil.com', allowed)).toBe(false)
    expect(isAllowedOrigin('not a url', allowed)).toBe(false)
  })

  it('keeps https://localhost out unless listed (only plain http dev origins are implicit)', () => {
    expect(isAllowedOrigin('https://localhost:5173', allowed)).toBe(false)
  })

  it('allows *.vercel.app previews only when opted in', () => {
    expect(isAllowedOrigin('https://preview.vercel.app', allowed)).toBe(false)
    process.env.CORS_ALLOW_VERCEL_PREVIEWS = 'true'
    expect(isAllowedOrigin('https://preview.vercel.app', allowed)).toBe(true)
  })
})
