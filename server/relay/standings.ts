import { stopping } from '../../src/game/drive.ts'
import { Trip, score, type TripView } from '../../src/game/trip.ts'
import type { Snapshot } from '../../src/net/protocol.ts'

export type LegReceipt = {
  before: string
  after: string
  final?: { route: string; points: number; day: number }
}
const stampKey = (s: TripView['history'][number]) =>
  [s.hazard, ...s.marks, Number(s.clear)].join('/')

// Only called after the driver's frame has been authorized and committed.
// Recalculate each stop. The player still controls the simulated lane inputs.
export function receipt(
  previous: Snapshot | null,
  current: Snapshot,
  day: number,
): LegReceipt | null {
  const t = current.trip
  if (!t || !current.result || previous?.phase !== 'drive' || previous.trip?.leg !== t.leg)
    return null
  const stamp = t.history[t.leg]
  const run = stopping(current.result)
  if (stamp.clear === run.hit || stamp.marks.some((m, i) => m !== t.marks[i])) return null
  if (current.result.visibility !== [48, 40, 32][t.leg] || current.metres < 232) return null
  const keys = t.history.map(stampKey)
  const before = keys.slice(0, -1).join('|')
  if (!t.route) return { before, after: keys.join('|') }
  const route = t.route
  // The route is revealed at the end. Verify the itinerary before counting it.
  for (let i = 0; i < t.history.length; i++) {
    const trip = new Trip(t.history.slice(0, i), 0, route)
    if (trip.hazard !== t.history[i].hazard) return null
    if (
      i === t.leg &&
      (trip.road.direction !== current.dir ||
        Math.abs(trip.road.truck - run.margin - current.metres) > 1.001)
    )
      return null
  }
  return { before, after: '', final: { route, points: score(t.history), day } }
}
