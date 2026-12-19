import { toKmh, type Drive, type Encounter } from '../game/drive.ts'

export type Phase = 'menu' | 'ready' | 'drive' | 'pause' | 'result'
export const warnings = ['Fog ahead', 'Slow down', 'Bend left', 'Bend right'] as const
export type Warning = (typeof warnings)[number]
/** Stamped by the driver at receipt. Speed is in displayed km/h, like the live HUD. */
export type Callout = { text: Warning; speed: number }
export type Snapshot = {
  phase: Phase
  metres: number
  speed: number
  visibility: number
  limit: number
  dir: number
  seen: boolean
  call: Callout | null
  result: Encounter | null
}
export function snapshot(d: Drive, phase: Phase, call: Callout | null = null): Snapshot {
  return {
    phase,
    metres: Math.round(d.metres),
    speed: d.done ? 0 : Math.round(toKmh(d.speed)),
    visibility: Math.round(d.visibility),
    limit: d.road.visibility,
    dir: d.road.direction,
    call,
    seen: !!d.sight,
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
    typeof s.seen === 'boolean' &&
    (s.call === null ||
      (s.call && warnings.includes(s.call.text) && within(s.call.speed, 0, 90))) &&
    (s.phase === 'result' ? s.seen && isEncounter(s.result!) : s.result === null)
  )
}
export type RoomDecision = {
  action: 'state' | 'warning' | 'compare'
  phase: Phase
  policy: string
}
export type Activity = { version: string; decisions: RoomDecision[] }
export type SharedReplay = { speed: number; hypothesis: boolean }
export function validReplay(value: SharedReplay, event: Encounter | null | undefined) {
  return (
    !!event &&
    !!value &&
    Number.isInteger(value.speed) &&
    within(value.speed, 5, 100) &&
    typeof value.hypothesis === 'boolean' &&
    (!value.hypothesis || event.reaction === null)
  )
}
export type FromServer =
  | { type: 'room'; code: string; role: 'driver' | 'guide'; address?: string }
  | { type: 'peer'; connected: boolean }
  | { type: 'error'; message: string }
  | { type: 'activity'; data: Activity }
  | { type: 'compare'; data: SharedReplay }
  | { type: 'state'; data: Snapshot }
  | { type: 'warning'; text: Warning }
