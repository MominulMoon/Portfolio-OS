import './env.js'
import { serve } from '@hono/node-server'
import app from './app.js'
import { runMigrations } from './lib/migrate.js'

const port = Number(process.env.PORT ?? 3001)
const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/ubuntu_portfolio'

async function main() {
  // Keep the database schema in sync with the committed migrations (set AUTO_MIGRATE=false to skip).
  if (process.env.AUTO_MIGRATE !== 'false') {
    const result = await runMigrations(connectionString)
    if (result.applied) {
      console.log('Database schema is up to date (drizzle migrations applied)')
    } else {
      console.warn(`Skipped database migrations: ${result.error}`)
    }
  }

  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`Hono API listening on http://localhost:${info.port}`)
  })
}

void main()
