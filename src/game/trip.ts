import { clamp, stopping, type Encounter, type Road } from './drive.ts'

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
  route?: string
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

// The postcard identifies scenery and choices only. It never identifies a room.
export const isRoute = (code: unknown) =>
  typeof code === 'string' && /^[A-Z]{2}[0-9]{2}$/.test(code)
function newRoute() {
  const letter = () => String.fromCharCode(65 + Math.floor(Math.random() * 26))
  return letter() + letter() + String(Math.floor(Math.random() * 100)).padStart(2, '0')
}
function routeRandom(code: string) {
  let value = parseInt(code, 36)
  // Disperse adjacent route numbers before the first choice.
  for (let i = 0; i < 3; i++) value = (value * 48271) % 2147483647
  return () => {
    value = (value * 48271) % 2147483647
    return value / 2147483647
  }
}

function shuffle<T>(items: readonly T[], random: () => number) {
  const deck = [...items]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

function gatePair(random: () => number, leg: number): Gate[] {
  const deck = shuffle(symbols, random)
  const avoid = leg === 2 ? shuffle([true, false], random) : [false, leg === 1]
  return gates.map((_, i) => ({
    signs: [deck.pop()!, deck.pop()!],
    take: random() < 0.5 ? 0 : 1,
    avoid: avoid[i],
  }))
}

export class Trip {
  readonly road: Road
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
    private readonly route = newRoute(),
  ) {
    this.leg = history.length
    // Repeat the same three draws in every room. Separate distance bands
    // prevent a team from timing every stop off the first obstacle.
    const plan = routeRandom(route)
    const starts = shuffle([310, 346, 382], plan)
    this.hazard = shuffle(hazards, plan)[this.leg]
    const random = routeRandom(route + this.leg)
    this.road = {
      truck: starts[this.leg] + Math.floor(random() * 28),
      direction: random() < 0.5 ? 1 : -1,
      visibility: [48, 40, 32][this.leg],
      firstBank: [76, 64, 55][this.leg],
    }
    // Draw all six signs in order. Seeding each pair with adjacent numbers
    // would correlate the correct lanes across different legs.
    const lanes = stops.map((_, leg) => gatePair(plan, leg))
    this.gates = lanes[this.leg]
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
  next(event: Encounter, repeat = false) {
    const history = this.finish(event)
    return history.length === stops.length
      ? new Trip([], Math.max(this.best, score(history)), repeat ? this.route : undefined)
      : new Trip(history, this.best, this.route)
  }
  // The phone gets one clue, never the lane mapping or the upcoming hazard.
  view(m: number, result?: Encounter | null): TripView {
    const i = gateAt(m)
    const gate = i >= 0 && toLock(i, m) > 0 ? this.gates[i] : null
    return {
      leg: this.leg,
      ...(result && this.leg === 2 ? { route: this.route } : {}),
      best: this.best,
      history: result ? this.finish(result) : this.history,
      marks: [...this.marks],
      clue: gate ? gate.signs[gate.avoid ? 1 - gate.take : gate.take] : null,
      avoid: gate?.avoid ?? false,
    }
  }
}
