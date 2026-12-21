import { z } from 'zod'
import { niches } from '../../db/schema'
export default ownerHandler(async (event) => {
  const input = await body(event, z.object({ name: z.string().trim().min(1, 'Give the niche a name').max(80), brief: z.string().max(4000).default('') }))
  const db = await useDb()
  const [row] = await db.insert(niches).values({ ...input, weights: DEFAULT_WEIGHTS }).onConflictDoNothing().returning({ id: niches.id })
  if (!row) throw fail('You already have a niche with that name', 409)
  return row
})
