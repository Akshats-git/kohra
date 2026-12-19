import { clamp, nextRoad, stopping, type Encounter } from './drive.ts'

export const stops = ['Murthal', 'Kundli', 'Delhi'] as const
export const hazards = ['Truck', 'Bus', 'Roadworks'] as const
export const symbols = ['Chai', 'Moon', 'Pine', 'Sun', 'Fish', 'Peak', 'Leaf', 'Bolt'] as const
export type SymbolName = (typeof symbols)[number]
export type Hazard = (typeof hazards)[number]
export type Lane = 0 | 1
type Mark = -1 | 0 | 1 // Wrong lane, no selection, correct lane
type Gate = { signs: [SymbolName, SymbolName]; take: Lane; avoid: boolean }
type Stamp = { hazard: Hazard; marks: Mark[]; clear: boolean }
export type TripView = {
  leg: number
  best: number
  history: Stamp[]
  marks: Mark[]
  clue: SymbolName | null
  avoid: boolean
}

// Commit with enough road left for the car to glide into the chosen lane.
export const gates = [116, 232]
const change = 30
export const gateAt = (m: number) => gates.findIndex((gate) => m < gate)
export const toLock = (index: number, m: number) => gates[index] - change - m
export const points = (stamp: Stamp) =>
  stamp.marks.filter((mark) => mark === 1).length + (stamp.clear ? 2 : 0)
export const score = (history: Stamp[]) => history.reduce((sum, stamp) => sum + points(stamp), 0)
export const routeCall = (t?: TripView) =>
  t?.clue ? (`${t.avoid ? 'Avoid' : 'Take'} ${t.clue}` as const) : null

function shuffle<T>(items: readonly T[]) {
  const deck = [...items]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export class Trip {
  readonly road = nextRoad()
  readonly gates: Gate[]
  readonly leg: number
  readonly marks: Mark[] = [0, 0]
  readonly hazard: Hazard
  private lane: Lane = 0
  private origin = 0
  private start = 0
  private picks: (Lane | null)[] = [null, null]
  constructor(
    readonly history: Stamp[] = [],
    readonly best = 0,
  ) {
    this.leg = history.length
    this.hazard = shuffle(hazards.filter((h) => !history.some((s) => s.hazard === h)))[0]
    this.road.visibility = [48, 40, 32][this.leg]
    this.road.firstBank = [76, 64, 55][this.leg]
    const deck = shuffle(symbols)
    const avoid = this.leg === 2 ? shuffle([true, false]) : [false, this.leg === 1]
    this.gates = gates.map((_, i) => ({
      signs: [deck.pop()!, deck.pop()!],
      take: Math.random() < 0.5 ? 0 : 1,
      avoid: avoid[i],
    }))
  }

  pick(index: number) {
    return this.picks[index]
  }
  choose(m: number, lane: Lane) {
    const i = gateAt(m)
    if (i < 0 || toLock(i, m) <= 0 || this.picks[i] === lane) return false
    this.picks[i] = lane
    this.origin = this.offset(m)
    this.start = m
    this.lane = lane
    return true
  }
  private offset(m: number) {
    const u = clamp((m - this.start) / change, 0, 1)
    return this.origin + (this.lane * 3.7 - this.origin) * u * u * (3 - 2 * u)
  }
  advance(from: number, to: number) {
    const i = gateAt(from)
    if (i >= 0 && toLock(i, from) > 0 && toLock(i, to) <= 0 && this.picks[i] !== null)
      this.marks[i] = this.picks[i] === this.gates[i].take ? 1 : -1
    return this.offset(to)
  }
  private finish(event: Encounter) {
    return [
      ...this.history,
      { hazard: this.hazard, marks: [...this.marks], clear: !stopping(event).hit },
    ]
  }
  next(event: Encounter) {
    const history = this.finish(event)
    return history.length === stops.length
      ? new Trip([], Math.max(this.best, score(history)))
      : new Trip(history, this.best)
  }
  // The phone gets one clue, never the lane mapping or the upcoming hazard.
  view(m: number, result?: Encounter | null): TripView {
    const i = gateAt(m)
    const gate = i >= 0 && toLock(i, m) > 0 ? this.gates[i] : null
    return {
      leg: this.leg,
      best: this.best,
      history: result ? this.finish(result) : this.history,
      marks: [...this.marks],
      clue: gate ? gate.signs[gate.avoid ? 1 - gate.take : gate.take] : null,
      avoid: gate?.avoid ?? false,
    }
  }
}
