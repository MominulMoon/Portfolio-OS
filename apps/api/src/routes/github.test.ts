import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import app from '../app.js'
import { sql } from '../db/index.js'
import { resetRateLimits } from '../lib/rate-limit.js'

afterAll(async () => {
  await sql.end({ timeout: 1 }).catch(() => {})
})

beforeEach(() => {
  resetRateLimits()
})

describe('github code viewer route validation', () => {
  it('rejects invalid repo names on /api/github/tree', async () => {
    const res = await app.request('/api/github/tree?repo=../../etc')
    expect(res.status).toBe(400)
  })

  it('rejects path traversal and invalid branches on /api/github/file', async () => {
    const traversal = await app.request('/api/github/file?repo=portfolio&path=../secret.env')
    expect(traversal.status).toBe(400)

    const leadingSlash = await app.request('/api/github/file?repo=portfolio&path=/etc/passwd')
    expect(leadingSlash.status).toBe(400)

    const badBranch = await app.request(
      '/api/github/file?repo=portfolio&path=README.md&branch=main..evil',
    )
    expect(badBranch.status).toBe(400)
  })
})
