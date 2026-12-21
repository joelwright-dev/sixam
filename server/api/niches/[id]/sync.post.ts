import { eq } from 'drizzle-orm'
import { niches } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const db = await useDb()
  const niche = found((await db.select().from(niches).where(eq(niches.id, idParam(event))))[0], 'Niche')
  try { return await syncResults(db, niche) }
  catch (error) { if (error instanceof GoogleError) throw fail(`YouTube: ${error.message}`, 502); throw error }
})
