import { eq } from 'drizzle-orm'
import { niches, topics } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const db = await useDb()
  const row = found((await db.select({ topic: topics, niche: niches }).from(topics).innerJoin(niches, eq(niches.id, topics.nicheId)).where(eq(topics.id, idParam(event))))[0], 'Topic')
  if (row.topic.status !== 'approved') throw fail('Approve the topic first', 409)
  await makeOptions(db, row.niche, row.topic)
  return { ok: true }
})
