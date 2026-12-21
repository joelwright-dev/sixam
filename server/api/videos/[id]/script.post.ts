import { and, eq } from 'drizzle-orm'
import { ledger, niches, options, topics, videos } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const db = await useDb()
  const row = found((await db.select({ video: videos, topic: topics, niche: niches, option: options }).from(videos)
    .innerJoin(topics, eq(topics.id, videos.topicId)).innerJoin(niches, eq(niches.id, videos.nicheId)).leftJoin(options, eq(options.id, videos.optionId))
    .where(eq(videos.id, idParam(event))))[0], 'Video')
  if (row.video.status !== 'making') throw fail('This video is already uploaded', 409)
  if (!row.option) throw fail('This video has no plan to write from. Paste your own script', 409)
  const { data, costCents } = await askScript(row.niche, row.topic, row.option, row.video.title)
  await db.transaction(async (tx) => {
    // A new script needs a new check, whatever was ticked before.
    const saved = await tx.update(videos).set({
      script: data.script, description: data.description, claims: data.claims.map(text => ({ text, checked: false, source: '' })),
      checks: { mechanics: false, original: false, watched: false },
    }).where(and(eq(videos.id, row.video.id), eq(videos.status, 'making'))).returning({ id: videos.id })
    if (saved.length && costCents) await tx.insert(ledger).values({ videoId: row.video.id, kind: 'cost', source: 'ai', cents: costCents, note: 'Script' })
  })
  return { ok: true }
})
