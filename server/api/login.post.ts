import { createHash, timingSafeEqual } from 'node:crypto'
import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { loginAttempts } from '../db/schema'

const digest = (text: string) => createHash('sha256').update(text).digest()

export default defineEventHandler(async (event) => {
  const { adminPassword } = useRuntimeConfig()
  if (adminPassword.length < 12) throw fail('Set NUXT_ADMIN_PASSWORD to at least 12 characters', 500)
  const { password } = await body(event, z.object({ password: z.string().max(500) }))
  const db = await useDb()
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const windowStart = new Date(Date.now() - 15 * 60_000)

  // Record first, then count, so parallel guesses can't slip past the limit.
  await db.delete(loginAttempts).where(lt(loginAttempts.at, windowStart))
  const [attempt] = await db.insert(loginAttempts).values({ ip }).returning()
  const [recent] = await db.select({ n: sql<number>`count(*)::int` }).from(loginAttempts).where(and(eq(loginAttempts.ip, ip), gt(loginAttempts.at, windowStart)))
  if (recent!.n > 8) throw fail('Too many tries. Wait 15 minutes', 429)
  if (!timingSafeEqual(digest(password), digest(adminPassword))) throw fail('Wrong password', 401)

  await db.delete(loginAttempts).where(eq(loginAttempts.id, attempt!.id))
  await setUserSession(event, { user: { owner: true } })
  return { ok: true }
})
