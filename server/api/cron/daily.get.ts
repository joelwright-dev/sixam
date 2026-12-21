import { createHash, timingSafeEqual } from 'node:crypto'
import { niches } from '../../db/schema'
const digest = (text: string) => createHash('sha256').update(text).digest()
/** Runs once a day from Vercel Cron. One niche or step failing never stops the others. */
export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET ?? ''
  if (secret.length < 16 || !timingSafeEqual(digest(getHeader(event, 'authorization') ?? ''), digest(`Bearer ${secret}`))) throw fail('Not allowed', 401)
  const db = await useDb()
  const report: Record<string, unknown>[] = []
  const attempt = async (fn: () => Promise<unknown>) => fn().catch(e => ({ error: e instanceof Error ? e.message : String(e) }))
  for (const niche of await db.select().from(niches)) {
    report.push({
      niche: niche.name,
      found: await attempt(() => findTopics(db, niche.id)),
      options: hasClaude() ? await attempt(() => catchUp(db, niche, 2)) : 'no key',
      results: niche.youtubeToken ? await attempt(() => syncResults(db, niche)) : 'not connected',
    })
  }
  console.log(JSON.stringify(report))
  return report
})
