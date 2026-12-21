import { count } from 'drizzle-orm'
import { niches, sources } from '../db/schema'
import type { Db } from './db'

const STARTERS = [
  ['Why boxer engines are hard on head gaskets', 'How the layout, coolant paths and clamping load combine at the gasket.'],
  ['What a flywheel really does', 'Why the engine needs stored momentum, and what changes when it gets lighter.'],
  ['How a turbo wastegate decides boost', 'The small valve that sets how hard a turbo engine works.'],
  ['Why synchros wear out before gears', 'The brass cone that matches shaft speeds on every shift.'],
  ['How a limited-slip differential knows which wheel is slipping', 'Clutch, viscous and helical types compared by mechanism.'],
  ['Why bolts are stretched on purpose', 'Clamping load, yield and why some bolts are used once.'],
  ['How plain bearings carry a crankshaft without touching it', 'The oil film that keeps metal apart, and how it fails.'],
  ['Why timing belts fail without warning', 'How the belt ages inside, and what happens in an interference engine.'],
] as const

/** First run only: sets up the car mechanicals and engineering workspace. */
export async function seed(db: Db): Promise<void> {
  const [row] = await db.select({ n: count() }).from(niches)
  if (row!.n) return
  const [niche] = await db.insert(niches).values({
    name: 'Car mechanicals and engineering',
    weights: DEFAULT_WEIGHTS,
    brief: 'How machines work and why they fail. Engines, gearboxes and industrial machines, explained one mechanism at a time with original diagrams, renders and workshop footage. Plain words first, then the engineering. No buying advice from an invented expert.',
  }).onConflictDoNothing().returning()
  if (!niche) return
  await db.insert(sources).values(['how engine parts work', 'gearbox failure explained', 'engineering how it works machine', 'Subaru engine explained']
    .map(value => ({ nicheId: niche.id, kind: 'youtube' as const, value }))).onConflictDoNothing()
  await addTopics(db, niche.id, STARTERS.map(([title, summary]) => ({ title, summary, origin: 'Starter idea', kind: 'evergreen' })))
}
