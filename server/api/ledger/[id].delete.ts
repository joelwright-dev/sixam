import { eq } from 'drizzle-orm'
import { ledger } from '../../db/schema'
export default ownerHandler(async (event) => {
  await (await useDb()).delete(ledger).where(eq(ledger.id, idParam(event)))
  return { ok: true }
})
