import { mkdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from './schema'
import type { Db } from '../utils/db'

/** Postgres in-process, for local development and tests only. */
export async function localDb(dir?: string): Promise<Db> {
  if (dir) mkdirSync(dir, { recursive: true })
  const db = drizzle(new PGlite(dir), { schema })
  await migrate(db, { migrationsFolder: './drizzle' })
  return db as unknown as Db
}
