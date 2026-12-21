import type { InternalApi } from 'nitropack/types'

export type Bundle = InternalApi['/api/niches/:id']['get']
export type Topic = Bundle['topics'][number]
export type Video = Bundle['videos'][number]

export function useNiche() {
  const list = useState<{ id: number, name: string }[]>('niches', () => [])
  const id = useState<number | null>('niche-id', () => null)
  const data = useState<Bundle | null>('niche-data', () => null)
  const notice = useState<{ text: string, bad: boolean } | null>('notice', () => null)

  async function refresh() {
    if (!id.value) return
    const wanted = id.value
    const next = await $fetch<Bundle>(`/api/niches/${wanted}`)
    if (id.value === wanted) data.value = next
  }

  async function pick(next: number) {
    id.value = next
    data.value = null
    localStorage.setItem('niche', String(next))
    await refresh()
  }

  async function start() {
    list.value = await $fetch('/api/niches')
    const saved = Number(localStorage.getItem('niche'))
    const first = list.value.find(n => n.id === saved) ?? list.value[0]
    if (first) await pick(first.id)
  }

  /** Runs one action, refreshes, and shows what went wrong. Returns undefined on failure. */
  async function act<T>(fn: () => Promise<T>, done?: string | ((result: T) => string)): Promise<T | undefined> {
    notice.value = null
    try {
      const result = await fn()
      await refresh()
      if (done) notice.value = { text: typeof done === 'string' ? done : done(result), bad: false }
      return result
    }
    catch (error) {
      const e = error as { statusCode?: number, data?: { message?: string }, message?: string }
      if (e.statusCode === 401) { await useUserSession().fetch(); await navigateTo('/login'); return }
      await refresh().catch(() => {})
      notice.value = { text: e.data?.message ?? e.message ?? 'Something went wrong', bad: true }
    }
  }
  return { list, id, data, notice, refresh, pick, start, act }
}

export const aud = (cents: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(cents / 100)
export const priority = (score: number | null) => score === null ? 'Not scored' : score >= 70 ? 'High' : score >= 50 ? 'Medium' : 'Low'
