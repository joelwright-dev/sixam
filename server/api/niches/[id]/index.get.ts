import { asc, desc, eq, inArray } from 'drizzle-orm'
import { ledger, links, niches, options, sources, topics, videos } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const id = idParam(event)
  const db = await useDb()
  const [row] = await db.select().from(niches).where(eq(niches.id, id))
  const { youtubeToken, ...niche } = found(row, 'Niche')
  const topicRows = await db.select().from(topics).where(eq(topics.nicheId, id)).orderBy(desc(topics.createdAt), asc(topics.id))
  const videoRows = await db.select().from(videos).where(eq(videos.nicheId, id)).orderBy(desc(videos.id))
  const videoIds = videoRows.map(v => v.id)
  const active = topicRows.filter(t => t.status === 'approved' || t.status === 'made').map(t => t.id)
  const optionRows = active.length ? await db.select().from(options).where(inArray(options.topicId, active)).orderBy(asc(options.id)) : []
  const linkRows = videoIds.length ? await db.select().from(links).where(inArray(links.videoId, videoIds)).orderBy(asc(links.id)) : []
  const ledgerRows = videoIds.length ? await db.select().from(ledger).where(inArray(ledger.videoId, videoIds)).orderBy(asc(ledger.id)) : []
  const money = await moneyFor(db, videoIds)
  const { googleClientId, youtubeApiKey } = useRuntimeConfig()
  return {
    niche: { ...niche, youtubeConnected: Boolean(youtubeToken) },
    setup: { claude: hasClaude(), google: Boolean(googleClientId), youtubeKey: Boolean(youtubeApiKey) },
    sources: await db.select().from(sources).where(eq(sources.nicheId, id)).orderBy(asc(sources.id)),
    topics: topicRows.map(t => ({ ...t, options: optionRows.filter(o => o.topicId === t.id) })),
    videos: videoRows.map((v) => {
      const items = linkRows.filter(l => l.videoId === v.id)
      const published = fullDescription(v.description, items)
      const m = money.get(v.id)!
      const review = Math.round(v.reviewMinutes / 60 * niche.hourlyRateCents)
      const closest = videoRows.filter(o => o.id !== v.id).reduce((max, o) => Math.max(max, similarity(v.script, o.script)), 0)
      return {
        ...v, links: items, ledger: ledgerRows.filter(l => l.videoId === v.id), published, blockers: blockers(v, published),
        similar: closest >= SIMILAR_LIMIT ? Math.round(closest * 100) : null,
        money: { income: m.income, costs: m.costs + review, review, profit: m.income - m.costs - review, bySource: m.bySource },
      }
    }),
  }
})
