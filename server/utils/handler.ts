import type { H3Event } from 'h3'
import type { ZodType } from 'zod'

/** Every private route goes through this, so a new route is closed unless it opts out. */
export function ownerHandler<T>(fn: (event: H3Event) => Promise<T>) {
  return defineEventHandler(async (event) => {
    await requireUserSession(event)
    return fn(event)
  })
}

export function idParam(event: H3Event): number {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isSafeInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Bad id' })
  return id
}

export async function body<T>(event: H3Event, schema: ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: parsed.error.issues[0]?.message ?? 'Bad request' })
  return parsed.data
}

export function found<T>(row: T | undefined, what: string): T {
  if (!row) throw createError({ statusCode: 404, message: `${what} not found` })
  return row
}

export const fail = (message: string, statusCode = 400) => createError({ statusCode, message })
