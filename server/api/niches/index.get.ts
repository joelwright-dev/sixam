import { asc } from 'drizzle-orm'
import { niches } from '../../db/schema'
export default ownerHandler(async () => {
  const db = await useDb()
  await seed(db)
  return db.select({ id: niches.id, name: niches.name }).from(niches).orderBy(asc(niches.id))
})
