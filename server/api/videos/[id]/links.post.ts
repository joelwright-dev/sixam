import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { links, niches, videos } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const input = await body(event, z.object({ kind: z.enum(['ebay', 'amazon', 'store', 'other']), label: z.string().trim().min(1, 'Give the link a label').max(120), url: z.string().trim().max(2000) }))
  const db = await useDb()
  const row = found((await db.select({ video: videos, niche: niches }).from(videos).innerJoin(niches, eq(niches.id, videos.nicheId)).where(eq(videos.id, idParam(event))))[0], 'Video')
  if (row.video.status !== 'making') throw fail('This video is already uploaded. Edit its links in YouTube Studio', 409)
  let url: string
  try { url = trackedUrl(input.kind, input.url, row.niche, row.video.id) }
  catch (error) { throw fail((error as Error).message) }
  await db.insert(links).values({ videoId: row.video.id, kind: input.kind, label: input.label, url })
  return { ok: true }
})
