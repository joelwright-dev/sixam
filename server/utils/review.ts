import type { videos } from '../db/schema'

type Video = Pick<typeof videos.$inferSelect, 'title' | 'script' | 'claims' | 'checks' | 'realisticAi' | 'status'>
export const SIMILAR_LIMIT = 0.25

/** Everything still stopping an upload. Empty means it can go. */
export function blockers(video: Video, description: string): string[] {
  const out: string[] = []
  if (video.status === 'uploaded') out.push('This video is already uploaded')
  const title = video.title.trim()
  if (!title) out.push('Add a title')
  if ([...title].length > 100) out.push('Shorten the title to 100 characters')
  if (/[<>]/.test(title + description)) out.push('Remove < and > from the title and description')
  if (Buffer.byteLength(description) > 5000) out.push('Shorten the description to 5,000 bytes')
  if (!video.script.trim()) out.push('Write or paste the script')
  const open = video.claims.filter(c => !c.checked).length
  if (open) out.push(`Check ${open} factual claim${open === 1 ? '' : 's'}`)
  if (!video.checks.mechanics) out.push('Confirm the mechanics shown are right')
  if (!video.checks.original) out.push('Confirm the visuals are yours or licensed')
  if (!video.checks.watched) out.push('Confirm you watched the final cut')
  if (video.realisticAi === null) out.push('Say whether it contains realistic AI visuals')
  return out
}

function shingles(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []
  const out = new Set<string>()
  for (let i = 0; i + 4 <= words.length; i++) out.add(words.slice(i, i + 4).join(' '))
  return out
}

/** Share of the shorter script's four-word phrases that also appear in the other one. */
export function similarity(a: string, b: string): number {
  const x = shingles(a), y = shingles(b)
  if (!x.size || !y.size) return 0
  let shared = 0
  for (const phrase of x) if (y.has(phrase)) shared++
  return shared / Math.min(x.size, y.size)
}
