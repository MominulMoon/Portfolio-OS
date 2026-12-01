import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

// Works both from src/ (tsx) and dist/ (compiled): both live one level below apps/api.
const here = path.dirname(fileURLToPath(import.meta.url))
const migrationsFolder = path.resolve(here, '../../drizzle')

export interface MigrationResult {
  applied: boolean
  error?: string
}

/**
 * Apply the committed SQL migrations in apps/api/drizzle.
 * Uses a dedicated single connection (migrations must not run on a pooled/prepared statement connection).
 */
export async function runMigrations(connectionString: string): Promise<MigrationResult> {
  if (!connectionString) return { applied: false, error: 'DATABASE_URL is not set' }

  const client = postgres(connectionString, { max: 1, prepare: false, connect_timeout: 5 })
  try {
    await migrate(drizzle(client), { migrationsFolder })
    return { applied: true }
  } catch (err) {
    return { applied: false, error: err instanceof Error ? err.message : String(err) }
  } finally {
    await client.end().catch(() => {})
  }
}
