import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { videos } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const input = await body(event, z.object({
    title: z.string().max(200),
    description: z.string().max(5000),
    script: z.string().max(60_000),
    claims: z.array(z.object({ text: z.string().max(1000), checked: z.boolean(), source: z.string().max(500) })).max(200),
    checks: z.object({ mechanics: z.boolean(), original: z.boolean(), watched: z.boolean() }),
    realisticAi: z.boolean().nullable(),
    reviewMinutes: z.number().int().min(0).max(100_000),
  }).partial())
  if (!Object.keys(input).length) throw fail('Nothing to change')
  const db = await useDb()
  const video = found((await db.select().from(videos).where(eq(videos.id, idParam(event))))[0], 'Video')
  if (video.status === 'uploaded' && Object.keys(input).some(k => k !== 'reviewMinutes')) throw fail('This video is already uploaded. Edit it in YouTube Studio', 409)
  await db.update(videos).set(input).where(eq(videos.id, video.id))
  return { ok: true }
})
