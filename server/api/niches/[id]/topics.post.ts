import { z } from 'zod'
export default ownerHandler(async (event) => {
  const input = await body(event, z.object({ title: z.string().trim().min(3, 'Give the topic a title').max(300), summary: z.string().max(600).default(''), kind: z.enum(['news', 'evergreen']).default('evergreen') }))
  const added = await addTopics(await useDb(), idParam(event), [{ ...input, origin: 'Added by you' }])
  if (!added) throw fail('That topic is already here, or was rejected before', 409)
  return { ok: true }
})
