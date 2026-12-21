import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { options, topics, videos } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const { title } = await body(event, z.object({ title: z.string().trim().min(1, 'Pick a title').max(100) }))
  const db = await useDb()
  return db.transaction(async (tx) => {
    const option = found((await tx.select().from(options).where(eq(options.id, idParam(event))))[0], 'Option')
    const [t] = await tx.update(topics).set({ status: 'made' }).where(and(eq(topics.id, option.topicId), eq(topics.status, 'approved'))).returning()
    const topic = found(t, 'Approved topic')
    const [video] = await tx.insert(videos).values({ nicheId: topic.nicheId, topicId: topic.id, optionId: option.id, title, predictedScore: topic.score }).returning({ id: videos.id })
    return video!
  })
})
