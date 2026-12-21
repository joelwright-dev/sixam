import { and, eq } from 'drizzle-orm'
import { topics, videos } from '../../../db/schema'
/** Starts a video with no AI plan, for topics you want to write yourself. */
export default ownerHandler(async (event) => {
  const db = await useDb()
  return db.transaction(async (tx) => {
    const [t] = await tx.update(topics).set({ status: 'made' }).where(and(eq(topics.id, idParam(event)), eq(topics.status, 'approved'))).returning()
    const topic = found(t, 'Approved topic')
    const [video] = await tx.insert(videos).values({ nicheId: topic.nicheId, topicId: topic.id, title: topic.title.slice(0, 100), predictedScore: topic.score }).returning({ id: videos.id })
    return video!
  })
})
