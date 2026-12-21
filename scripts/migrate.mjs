import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

// Preview builds often share the production database, so only production builds change it.
if (process.env.VERCEL && process.env.VERCEL_ENV !== 'production') {
  console.log('Preview build: skipping migrations')
  process.exit(0)
}
const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!connectionString) {
  console.error('DATABASE_URL is not set. Connect a Postgres database to the project first.')
  process.exit(1)
}
const pool = new pg.Pool({ connectionString, max: 1 })
await migrate(drizzle(pool), { migrationsFolder: './drizzle' })
await pool.end()
console.log('Migrations applied')
