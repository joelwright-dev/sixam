import { eq } from 'drizzle-orm'
import { links } from '../../db/schema'
export default ownerHandler(async (event) => {
  await (await useDb()).delete(links).where(eq(links.id, idParam(event)))
  return { ok: true }
})
