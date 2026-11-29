import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema.js'

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/ubuntu_portfolio'

const isNeonPooler = connectionString.includes('-pooler.')

export const sql = postgres(connectionString, {
  max: 10,
  prepare: !isNeonPooler,
  connect_timeout: 3,
})
export const db = drizzle(sql, { schema })
