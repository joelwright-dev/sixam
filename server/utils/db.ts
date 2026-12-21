import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from '../db/schema'

export type Db = NodePgDatabase<typeof schema>
let ready: Promise<Db> | undefined

export function useDb(): Promise<Db> {
  ready ??= connect().catch((error) => { ready = undefined; throw error })
  return ready
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 })
    // An idle connection closed by the host must not crash the function.
    pool.on('error', error => console.error('Database pool:', error.message))
    return drizzle(pool, { schema })
  }
  if (import.meta.dev) {
    const { localDb } = await import('../db/local')
    return localDb('.data/db')
  }
  throw new Error('DATABASE_URL is not set')
}
