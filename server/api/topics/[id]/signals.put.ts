import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { niches, topics } from '../../../db/schema'
const n = z.number().min(0).max(10)
export default ownerHandler(async (event) => {
  const signals = await body(event, z.object({ demand: n, competition: n, shelfLife: n, incomeFit: n, effort: n }))
  const db = await useDb()
  const row = found((await db.select({ topic: topics, weights: niches.weights }).from(topics).innerJoin(niches, eq(niches.id, topics.nicheId)).where(eq(topics.id, idParam(event))))[0], 'Topic')
  await db.update(topics).set({ signals, score: scoreTopic(signals, row.weights), scoreReason: 'Set by you' }).where(eq(topics.id, row.topic.id))
  return { ok: true }
})
