import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { ledger, videos } from '../../../db/schema'
const cents = z.number().int().min(1, 'Enter an amount').max(100_000_000)
const note = z.string().trim().max(200).default('')
export default ownerHandler(async (event) => {
  const input = await body(event, z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('income'), source: z.enum(['affiliate', 'store', 'sponsor', 'other']), cents, note }),
    z.object({ kind: z.literal('cost'), source: z.enum(['ai', 'production', 'store', 'other']), cents, note }),
  ]))
  const db = await useDb()
  const video = found((await db.select({ id: videos.id }).from(videos).where(eq(videos.id, idParam(event))))[0], 'Video')
  await db.insert(ledger).values({ ...input, videoId: video.id })
  return { ok: true }
})
