import type { Signals } from '../db/schema'

export const DEFAULT_WEIGHTS: Signals = { demand: 30, competition: 20, shelfLife: 15, incomeFit: 25, effort: 10 }

const clamp = (n: number) => Math.min(10, Math.max(0, Number.isFinite(n) ? n : 0))

export function clampSignals(s: Signals): Signals {
  return { demand: clamp(s.demand), competition: clamp(s.competition), shelfLife: clamp(s.shelfLife), incomeFit: clamp(s.incomeFit), effort: clamp(s.effort) }
}

/** Weighted 0-100 score. Low competition and low effort raise it. */
export function scoreTopic(signals: Signals, weights: Signals): number {
  const s = clampSignals(signals)
  const parts: [number, number][] = [
    [s.demand, weights.demand],
    [10 - s.competition, weights.competition],
    [s.shelfLife, weights.shelfLife],
    [s.incomeFit, weights.incomeFit],
    [10 - s.effort, weights.effort],
  ]
  const total = parts.reduce((sum, [, w]) => sum + w, 0)
  if (total <= 0) return 0
  return Math.round(parts.reduce((sum, [value, w]) => sum + value * w, 0) / total * 10)
}
