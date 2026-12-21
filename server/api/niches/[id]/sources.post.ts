import { z } from 'zod'
import { sources } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const input = await body(event, z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('feed'), value: z.url({ protocol: /^https$/, error: 'Feed addresses must start with https://' }) }),
    z.object({ kind: z.literal('youtube'), value: z.string().trim().min(2, 'Type a search').max(200) }),
  ]))
  await (await useDb()).insert(sources).values({ ...input, nicheId: idParam(event) }).onConflictDoNothing()
  return { ok: true }
})
