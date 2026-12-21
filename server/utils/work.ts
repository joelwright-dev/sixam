import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import Parser from 'rss-parser'
import { ledger, niches, options, sources, topics, videos } from '../db/schema'
import type { Evidence } from '../db/schema'
import type { Db } from './db'

type Niche = typeof niches.$inferSelect
type Topic = typeof topics.$inferSelect
export interface Found { title: string, summary?: string, url?: string, origin: string, kind: 'news' | 'evergreen', evidence?: Evidence }

export const topicKey = (title: string) => (title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ').slice(0, 200)
const plain = (text: string) => text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

/** Adds topics to the inbox, skipping anything this niche has seen before, rejected ones included. */
export async function addTopics(db: Db, nicheId: number, items: Found[]): Promise<number> {
  const rows = items.map(i => ({
    nicheId, key: topicKey(i.title), title: plain(i.title).slice(0, 300), summary: plain(i.summary ?? '').slice(0, 600),
    url: i.url && /^https?:\/\//.test(i.url) ? i.url : '', origin: i.origin.slice(0, 120), kind: i.kind, evidence: i.evidence ?? {},
  })).filter(r => r.key)
  if (!rows.length) return 0
  return (await db.insert(topics).values(rows).onConflictDoNothing().returning({ id: topics.id })).length
}

async function readFeed(url: string): Promise<Found[]> {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'sixam feed reader' } })
  if (!response.ok) throw new Error(`Feed answered ${response.status}`)
  const feed = await new Parser().parseString(await response.text())
  const cutoff = Date.now() - 14 * 86_400_000
  return feed.items
    .filter(i => i.title && (!i.isoDate || Date.parse(i.isoDate) > cutoff))
    .slice(0, 20)
    .map(i => ({ title: i.title!, summary: i.contentSnippet ?? '', url: i.link, origin: feed.title || new URL(url).hostname, kind: 'news' as const }))
}

/** How far a video outran its channel. Items without figures rank last. */
const pull = (f: Found) => f.evidence?.views && f.evidence.subscribers ? f.evidence.views / f.evidence.subscribers : 0

/** Has Claude filter, group and name the raw finds. Each topic keeps its strongest source as evidence. */
async function distil(niche: Niche, found: Found[], known: string[]): Promise<Found[]> {
  const leads = found.slice(0, 60)
  const { data } = await askDistil(niche, leads.map((f, n) => ({ n, title: f.title, summary: (f.summary ?? '').slice(0, 200), from: f.origin, views: f.evidence?.views, subscribers: f.evidence?.subscribers })), known.slice(0, 300))
  return data.topics.flatMap((t): Found[] => {
    const from = [...new Set(t.sources)].map(n => leads[n]).filter((f): f is Found => !!f).sort((a, b) => pull(b) - pull(a))
    const best = from[0]
    if (!best || !t.title.trim()) return []
    return [{
      title: t.title, summary: t.summary.trim() || 'Found from rising videos.', url: best.url, kind: from.some(f => f.kind === 'news') ? 'news' : 'evergreen', evidence: best.evidence,
      origin: from.length > 1 ? `${best.origin} and ${from.length - 1} more` : best.origin,
    }]
  })
}

export async function findTopics(db: Db, nicheId: number): Promise<{ added: number, errors: string[] }> {
  let added = 0
  const errors: string[] = []
  const smart = hasClaude()
  const found: Found[] = []
  for (const source of await db.select().from(sources).where(eq(sources.nicheId, nicheId))) {
    let lastError: string | null = null
    try {
      const items = source.kind === 'feed'
        ? await readFeed(source.value)
        : (await risingVideos(source.value)).map((v): Found => ({
            title: v.title, url: `https://www.youtube.com/watch?v=${v.id}`, origin: `YouTube: ${v.channel}`, kind: 'evergreen',
            evidence: { views: v.views, subscribers: v.subscribers, ageDays: v.ageDays, channel: v.channel },
          }))
      if (smart) found.push(...items)
      else added += await addTopics(db, nicheId, items)
    }
    catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      errors.push(`${source.value}: ${lastError}`)
    }
    await db.update(sources).set({ lastError, lastRunAt: new Date() }).where(eq(sources.id, source.id))
  }
  if (smart && found.length) {
    try {
      const [niche] = await db.select().from(niches).where(eq(niches.id, nicheId))
      // Topics saved straight from a video, before results were distilled, have no summary. They say nothing about
      // which subjects are covered, so they neither block a subject nor mark their video as read.
      const have = (await db.select({ title: topics.title, url: topics.url, summary: topics.summary }).from(topics).where(eq(topics.nicheId, nicheId)))
        .filter(t => t.summary || !t.url.includes('youtube.com/watch'))
      // A video or article that already led to a topic is not read again
      const seen = new Set(have.map(t => t.url).filter(Boolean))
      const fresh = found.filter(f => !f.url || !seen.has(f.url))
      if (niche && fresh.length) added += await addTopics(db, nicheId, await distil(niche, fresh, have.map(t => t.title)))
    }
    catch (error) {
      errors.push(`Could not turn the results into topics: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return { added, errors }
}

export async function rateTopic(db: Db, niche: Niche, topic: Topic): Promise<void> {
  const { data } = await askScore(niche, topic)
  const signals = clampSignals(data)
  await db.update(topics).set({ signals, score: scoreTopic(signals, niche.weights), scoreReason: data.reason }).where(eq(topics.id, topic.id))
}

export async function makeOptions(db: Db, niche: Niche, topic: Topic): Promise<void> {
  const { data } = await askOptions(niche, topic)
  if (!data.options.length) throw fail('Claude returned no options. Try again', 502)
  await db.transaction(async (tx) => {
    await tx.delete(options).where(eq(options.topicId, topic.id))
    await tx.insert(options).values(data.options.slice(0, 3).map(o => ({ ...o, titles: o.titles.slice(0, 3), topicId: topic.id })))
  })
}

/** Finishes approved topics whose score or options are missing, for example after a timeout. */
export async function catchUp(db: Db, niche: Niche, limit: number): Promise<number> {
  const waiting = await db.select({ topic: topics }).from(topics).leftJoin(options, eq(options.topicId, topics.id))
    .where(and(eq(topics.nicheId, niche.id), eq(topics.status, 'approved'), isNull(options.id))).limit(limit)
  for (const { topic } of waiting) {
    if (topic.score === null) await rateTopic(db, niche, topic)
    await makeOptions(db, niche, topic)
  }
  return waiting.length
}

export async function syncResults(db: Db, niche: Niche): Promise<{ videos: number, revenue: boolean }> {
  const rows = await db.select().from(videos).where(and(eq(videos.nicheId, niche.id), eq(videos.status, 'uploaded')))
  const byId = new Map(rows.filter(v => v.youtubeId).map(v => [v.youtubeId!, v]))
  if (!byId.size) return { videos: 0, revenue: false }
  const token = await accessToken(niche)
  const ids = [...byId.keys()]
  for (const remote of await remoteVideos(token, ids)) {
    await db.update(videos).set({ privacy: remote.privacy }).where(eq(videos.youtubeId, remote.id))
  }
  const since = new Date(Math.min(...rows.map(v => (v.uploadedAt ?? v.createdAt).getTime())) - 86_400_000)
  const stats = await videoStats(token, ids, since)
  for (const s of stats) {
    const video = byId.get(s.id)
    if (!video) continue
    await db.update(videos).set({ views: s.views, minutesWatched: s.minutes, averageSeconds: s.averageSeconds, syncedAt: new Date() }).where(eq(videos.id, video.id))
    if (s.revenue !== null) {
      const cents = Math.round(s.revenue * 100)
      await db.insert(ledger).values({ videoId: video.id, kind: 'income', source: 'ads', cents, note: 'YouTube estimate', syncKey: `yt:${s.id}` })
        .onConflictDoUpdate({ target: ledger.syncKey, set: { cents } })
    }
  }
  return { videos: stats.length, revenue: stats.some(s => s.revenue !== null) }
}

export interface Money { videoId: number, income: number, costs: number, bySource: Record<string, number> }

export async function moneyFor(db: Db, videoIds: number[]): Promise<Map<number, Money>> {
  const out = new Map<number, Money>(videoIds.map(id => [id, { videoId: id, income: 0, costs: 0, bySource: {} }]))
  if (!videoIds.length) return out
  const rows = await db.select({ videoId: ledger.videoId, kind: ledger.kind, source: ledger.source, cents: sql<number>`sum(${ledger.cents})::int` })
    .from(ledger).where(inArray(ledger.videoId, videoIds)).groupBy(ledger.videoId, ledger.kind, ledger.source)
  for (const row of rows) {
    const money = out.get(row.videoId)!
    if (row.kind === 'income') { money.income += row.cents; money.bySource[row.source] = (money.bySource[row.source] ?? 0) + row.cents }
    else money.costs += row.cents
  }
  return out
}
