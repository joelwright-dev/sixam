import { eq, inArray, and } from 'drizzle-orm'
import { niches, topics } from '../../../db/schema'
/** Approves, then sets the priority. The approval stands even if scoring fails. */
export default ownerHandler(async (event) => {
  const db = await useDb()
  const [topic] = await db.update(topics).set({ status: 'approved', rejectReason: null })
    .where(and(eq(topics.id, idParam(event)), inArray(topics.status, ['inbox', 'rejected', 'approved']))).returning()
  const t = found(topic, 'Topic')
  if (t.score !== null || !hasClaude()) return { scored: t.score !== null }
  const niche = found((await db.select().from(niches).where(eq(niches.id, t.nicheId)))[0], 'Niche')
  await rateTopic(db, niche, t)
  return { scored: true }
})
