import type { Standing } from '../game/daily.ts'
import {
  gateAt,
  hazards,
  isRoute,
  routeCall,
  symbols,
  toLock,
  type TripView,
} from '../game/trip.ts'
import { forecastAt, toKmh, type Drive, type Encounter } from '../game/drive.ts'

export type Phase = 'menu' | 'ready' | 'drive' | 'pause' | 'result'
export const warnings = ['Fog ahead', 'Slow down', 'Bend left', 'Bend right'] as const
export type Warning = (typeof warnings)[number] | NonNullable<ReturnType<typeof routeCall>>
export const validWarning = (value: unknown, trip?: TripView) =>
  warnings.some((w) => w === value) || (typeof value === 'string' && value === routeCall(trip))
/** Stamped by the driver at receipt. Speed is in displayed km/h, like the live HUD. */
export type Callout = { text: Warning; speed: number; lead?: number }
export type ReceivedCall = Callout & { at: number }
/** Anchor the comparison to the first slowdown request, falling back to the first call. */
export function receivedCall(d: Drive, current: ReceivedCall | null, text: Warning): ReceivedCall {
  if (current && (text !== 'Slow down' || current.text === 'Slow down')) return current
  return { text, speed: Math.round(toKmh(d.speed)), at: d.elapsed }
}
export function callSummary(d: Drive, call: ReceivedCall | null): Callout | null {
  if (!call) return null
  const { text, speed, at } = call
  if (!d.sight) return { text, speed }
  return { text, speed, lead: Math.max(0, d.elapsed - d.sinceSight - at) }
}
export type Snapshot = {
  phase: Phase
  trip?: TripView
  metres: number
  speed: number
  visibility: number
  limit: number
  dir: number
  seen: boolean
  call: Callout | null
  result: Encounter | null
  retry: boolean
  variant?: number
  previous: Encounter | null
}
export function snapshot(d: Drive, phase: Phase, call: Callout | null = null): Snapshot {
  return {
    phase,
    metres: Math.floor(d.metres),
    ...(d.trip ? { trip: d.trip.view(d.metres, phase === 'result' ? d.sight : null) } : {}),
    speed: d.done ? 0 : Math.round(toKmh(d.speed)),
    visibility: Math.round(d.visibility),
    limit: forecastAt(d.road, d.metres),
    dir: d.road.direction,
    call,
    seen: !!d.sight,
    result: phase === 'result' ? d.sight : null,
    retry: !!d.previous,
    ...(phase === 'result' ? { variant: d.variant } : {}),
    previous: phase === 'result' ? (d.previous?.event ?? null) : null,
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
function validTrip(t: TripView, s: Snapshot) {
  if (
    !t ||
    s.retry ||
    !Number.isInteger(t.leg) ||
    !within(t.leg, 0, 2) ||
    !Number.isInteger(t.best) ||
    !within(t.best, 0, 12)
  )
    return false
  const marks = (m: unknown) =>
    Array.isArray(m) && m.length === 2 && m.every((v) => [-1, 0, 1].includes(v))
  const i = gateAt(s.metres)
  const active = i >= 0 && toLock(i, s.metres) > 0
  return (
    (s.phase === 'result' && t.leg === 2 ? isRoute(t.route) : t.route === undefined) &&
    marks(t.marks) &&
    typeof t.avoid === 'boolean' &&
    (active ? !s.seen && symbols.includes(t.clue!) : t.clue === null && !t.avoid) &&
    Array.isArray(t.history) &&
    t.history.length === t.leg + Number(s.phase === 'result') &&
    t.history.every(
      (stamp) =>
        stamp &&
        hazards.includes(stamp.hazard) &&
        typeof stamp.clear === 'boolean' &&
        marks(stamp.marks),
    )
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
    (s.trip === undefined || validTrip(s.trip, s)) &&
    (s.call === null ||
      (s.call &&
        warnings.some((w) => w === s.call?.text) &&
        within(s.call.speed, 0, 90) &&
        (s.call.lead === undefined ||
          (s.seen && within(s.call.lead, 0, Number.MAX_SAFE_INTEGER))))) &&
    typeof s.retry === 'boolean' &&
    (s.phase === 'result'
      ? s.seen &&
        Number.isInteger(s.variant) &&
        within(s.variant, 0, 119) &&
        isEncounter(s.result!) &&
        s.result!.visibility === s.limit &&
        (s.retry
          ? isEncounter(s.previous!) && s.previous!.visibility === s.limit
          : s.previous === null)
      : s.result === null && s.previous === null)
  )
}
export type RoomDecision = {
  action: 'state' | 'warning' | 'compare' | 'predict'
  seat: 'driver' | 'guide'
  phase: Phase
  /** The determining Cedar policy, or empty when nothing permitted the request. */
  policy: string
  allowed: boolean
  /** Time the policy engine took to answer, in milliseconds. */
  ms: number
}
/** Which Cedar engine judged the room, and where it ran. */
export type Activity = { engine: string; where: string; decisions: RoomDecision[] }
export type SharedReplay =
  { mode: 'speed'; speed: number; hypothesis: boolean } | { mode: 'previous' }
export function validReplay(
  value: SharedReplay,
  event: Encounter | null | undefined,
  previous?: Encounter | null,
) {
  if (!event || !value) return false
  if (value.mode === 'previous') return !!previous && previous.visibility === event.visibility
  return (
    value.mode === 'speed' &&
    Number.isInteger(value.speed) &&
    within(value.speed, 5, 100) &&
    typeof value.hypothesis === 'boolean' &&
    (!value.hypothesis || event.reaction === null)
  )
}
export type Guess = 'stop' | 'hit'
export type Predictions = { mine: Guess | null; other: Guess | 'locked' | null }
export type FromServer =
  | { type: 'standing'; seq: number; data: Standing }
  | { type: 'prediction'; seq: number; data: Predictions }
  | { type: 'check' }
  | { type: 'room'; code: string; role: 'driver' | 'guide'; address?: string }
  | { type: 'peer'; connected: boolean }
  | { type: 'error'; message: string }
  | { type: 'activity'; data: Activity }
  | { type: 'compare'; data: SharedReplay }
  | { type: 'state'; seq: number; data: Snapshot }
  | { type: 'warning'; text: Warning }
