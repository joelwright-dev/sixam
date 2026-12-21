import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { links, niches, videos } from '../../../db/schema'
/** Records a finished upload after checking with YouTube that it is on this niche's channel. */
export default ownerHandler(async (event) => {
  const { youtubeId } = await body(event, z.object({ youtubeId: z.string().regex(/^[\w-]{11}$/, 'That is not a YouTube video ID') }))
  const db = await useDb()
  const row = found((await db.select({ video: videos, niche: niches }).from(videos).innerJoin(niches, eq(niches.id, videos.nicheId)).where(eq(videos.id, idParam(event))))[0], 'Video')
  const open = blockers(row.video, fullDescription(row.video.description, await db.select().from(links).where(eq(links.videoId, row.video.id))))
  if (open.length) throw fail(open.join('. '), 409)
  let remote: RemoteVideo | undefined
  try { remote = (await remoteVideos(await accessToken(row.niche), [youtubeId]))[0] }
  catch (error) { if (error instanceof GoogleError) throw fail(`YouTube: ${error.message}`, 502); throw error }
  if (!remote || remote.channelId !== row.niche.youtubeChannelId) throw fail('That video is not on this niche\'s channel')
  const [taken] = await db.select({ id: videos.id }).from(videos).where(eq(videos.youtubeId, youtubeId))
  if (taken) throw fail('Another video here already uses that YouTube ID', 409)
  await db.update(videos).set({ status: 'uploaded', youtubeId, privacy: remote.privacy, uploadedAt: new Date() }).where(and(eq(videos.id, row.video.id), eq(videos.status, 'making')))
  return { ok: true }
})
