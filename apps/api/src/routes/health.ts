import { Hono } from 'hono'
import { sql } from '../db/index.js'

export const healthRoute = new Hono().get('/', async (c) => {
  let database: 'connected' | 'disconnected' = 'disconnected'
  try {
    await sql`SELECT 1`
    database = 'connected'
  } catch {
    database = 'disconnected'
  }

  return c.json({
    ok: true,
    database,
    timestamp: new Date().toISOString(),
  })
})
