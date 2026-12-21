import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { links, niches, videos } from '../../../db/schema'
/** Second approval gate: refuses until every check passes, then opens an upload to YouTube. */
export default ownerHandler(async (event) => {
  const input = await body(event, z.object({
    size: z.number().int().min(1).max(256 * 1024 ** 3),
    type: z.string().regex(/^video\/[\w.+-]+$/, 'Choose a video file'),
    publishAt: z.iso.datetime().optional(),
  }))
  if (input.publishAt && Date.parse(input.publishAt) < Date.now() + 15 * 60_000) throw fail('Schedule it at least 15 minutes ahead')
  const db = await useDb()
  const row = found((await db.select({ video: videos, niche: niches }).from(videos).innerJoin(niches, eq(niches.id, videos.nicheId)).where(eq(videos.id, idParam(event))))[0], 'Video')
  const description = fullDescription(row.video.description, await db.select().from(links).where(eq(links.videoId, row.video.id)).orderBy(links.id))
  const open = blockers(row.video, description)
  if (open.length) throw fail(open.join('. '), 409)
  try {
    const url = await openUpload(await accessToken(row.niche), { ...input, title: row.video.title.trim(), description, realisticAi: row.video.realisticAi!, origin: getRequestURL(event, { xForwardedProto: true, xForwardedHost: true }).origin })
    return { url }
  }
  catch (error) { if (error instanceof GoogleError) throw fail(`YouTube: ${error.message}`, 502); throw error }
})
