import { toKmh, type Drive, type Encounter } from '../game/drive.ts'

export type Phase = 'menu' | 'ready' | 'drive' | 'pause' | 'result'
export const warnings = ['Fog ahead', 'Slow down', 'Bend left', 'Bend right'] as const
export type Warning = (typeof warnings)[number]
export type Snapshot = {
  phase: Phase
  metres: number
  speed: number
  visibility: number
  limit: number
  dir: number
  result: Encounter | null
}
export function snapshot(d: Drive, phase: Phase): Snapshot {
  return {
    phase,
    metres: Math.round(d.metres),
    speed: Math.round(toKmh(d.speed)),
    visibility: Math.round(d.visibility),
    limit: d.road.visibility,
    dir: d.road.direction,
    result: phase === 'result' ? d.sight : null,
  }
}
function within(value: unknown, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}
export function isEncounter(e: Encounter) {
  return (
    e &&
    within(e.speed, 0.001, 25.001) &&
    within(e.visibility, 10, 120) &&
    (e.reaction === null || within(e.reaction, 0, e.visibility / e.speed + 0.01))
  )
}
export function validState(s: Snapshot) {
  return (
    s &&
    ['ready', 'drive', 'pause', 'result'].includes(s.phase) &&
    within(s.metres, 0, 500) &&
    within(s.speed, 0, 91) &&
    within(s.visibility, 10, 120) &&
    within(s.limit, 10, 120) &&
    (s.dir === 1 || s.dir === -1) &&
    (s.phase === 'result' ? isEncounter(s.result!) : s.result === null)
  )
}
export type FromServer =
  | { type: 'room'; code: string; role: 'driver' | 'guide'; address?: string }
  | { type: 'peer'; connected: boolean }
  | { type: 'error'; message: string }
  | { type: 'state'; data: Snapshot }
  | { type: 'warning'; text: Warning }
