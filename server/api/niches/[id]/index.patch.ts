import { and, eq, isNotNull } from 'drizzle-orm'
import { z } from 'zod'
import { niches, topics } from '../../../db/schema'
const weight = z.number().min(0).max(100)
export default ownerHandler(async (event) => {
  const id = idParam(event)
  const input = await body(event, z.object({
    name: z.string().trim().min(1).max(80),
    brief: z.string().max(4000),
    hourlyRateCents: z.number().int().min(0).max(1_000_000),
    storeUrl: z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'The store address must start with https://' })]),
    amazonTag: z.string().trim().regex(/^[\w-]*$/, 'That tracking ID has characters Amazon does not use').max(60),
    ebayCampaignId: z.string().trim().regex(/^\d*$/, 'The eBay campaign ID is numbers only').max(20),
    weights: z.object({ demand: weight, competition: weight, shelfLife: weight, incomeFit: weight, effort: weight }),
  }).partial())
  if (!Object.keys(input).length) throw fail('Nothing to change')
  const db = await useDb()
  await db.transaction(async (tx) => {
    const [row] = await tx.update(niches).set(input).where(eq(niches.id, id)).returning()
    const niche = found(row, 'Niche')
    if (!input.weights) return
    const scored = await tx.select().from(topics).where(and(eq(topics.nicheId, id), isNotNull(topics.signals)))
    for (const t of scored) await tx.update(topics).set({ score: scoreTopic(t.signals!, niche.weights) }).where(eq(topics.id, t.id))
  })
  return { ok: true }
})
