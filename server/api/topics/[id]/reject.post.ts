import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { topics } from '../../../db/schema'
export default ownerHandler(async (event) => {
  const { reason } = await body(event, z.object({ reason: z.string().trim().max(300).default('') }))
  const [row] = await (await useDb()).update(topics).set({ status: 'rejected', rejectReason: reason })
    .where(and(eq(topics.id, idParam(event)), inArray(topics.status, ['inbox', 'approved']))).returning({ id: topics.id })
  found(row, 'Topic')
  return { ok: true }
})
