import { desc, eq } from 'drizzle-orm'
import { niches, topics } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const id = idParam(event)
  const db = await useDb()
  const niche = found((await db.select().from(niches).where(eq(niches.id, id)))[0], 'Niche')
  const known = await db.select({ title: topics.title }).from(topics).where(eq(topics.nicheId, id)).orderBy(desc(topics.id)).limit(200)
  const { data } = await askIdeas(niche, known.map(t => t.title))
  return { added: await addTopics(db, id, data.ideas.map(i => ({ ...i, origin: 'Claude idea', kind: 'evergreen' }))) }
})
