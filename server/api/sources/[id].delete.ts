import { eq } from 'drizzle-orm'
import { sources } from '../../db/schema'
export default ownerHandler(async (event) => {
  await (await useDb()).delete(sources).where(eq(sources.id, idParam(event)))
  return { ok: true }
})
