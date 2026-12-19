import type { Trip } from './trip.ts'

/** All simulation distances are measured from the front bumper, in metres. */
export const DECEL = 5
export const STEP = 1 / 120
export const toKmh = (v: number) => v * 3.6
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

export type Encounter = { speed: number; visibility: number; reaction: number | null }
export function stopping({ speed, visibility, reaction }: Encounter) {
  const delay = reaction ?? Infinity
  const rolling = delay * speed
  const needed = rolling + (speed * speed) / (2 * DECEL)
  const hit = needed - visibility > 1e-7
  const impact = hit
    ? Math.sqrt(Math.max(0, speed ** 2 - 2 * DECEL * Math.max(0, visibility - rolling)))
    : 0
  const duration = rolling >= visibility ? visibility / speed : delay + (speed - impact) / DECEL
  const margin = Math.max(0, visibility - needed)
  function at(time: number) {
    const t = clamp(time, 0, duration)
    const braking = Math.max(0, t - delay)
    return {
      metres: Math.min(visibility, speed * t - (DECEL * braking ** 2) / 2),
      speed: Math.max(0, speed - DECEL * braking),
    }
  }
  return { hit, impact, duration, needed, margin, at }
}

export type Controls = { gas: boolean; brake: boolean; left: boolean; right: boolean }
export const neutral = (): Controls => ({ gas: false, brake: false, left: false, right: false })
export type Road = { truck: number; visibility: number; direction: number; firstBank?: number }
export const firstRoad: Road = { truck: 350, visibility: 40, direction: 1, firstBank: 68 }
export const nextRoad = (): Road => ({
  truck: 310 + Math.floor(Math.random() * 100),
  firstBank: [48, 55, 64, 76][Math.floor(Math.random() * 4)],
  visibility: [32, 36, 40, 45, 50][Math.floor(Math.random() * 5)],
  direction: Math.random() < 0.5 ? 1 : -1,
})
// Route distances in metres. Every generated encounter begins after the
// second bank has settled. The navigator learns the next value on the way out.
export const fog = { entry: 32, first: 77, update: 105, gap: 157, return: 190, dense: 248 }
export function forecastAt(road: Road, metres: number) {
  return metres < fog.update ? (road.firstBank ?? 68) : road.visibility
}
function blend(start: number, end: number, metres: number) {
  const t = clamp((metres - start) / (end - start), 0, 1)
  return t * t * (3 - 2 * t)
}
export function visibilityAt(road: Road, metres: number) {
  const first = blend(fog.entry, fog.first, metres) - blend(fog.update, fog.gap, metres)
  return (
    120 -
    (120 - (road.firstBank ?? 68)) * first -
    (120 - road.visibility) * blend(fog.return, fog.dense, metres)
  )
}
// A shallow S leads to a straight. Both the navigator and windshield sample this curve.
export function centre(road: Road, z: number) {
  const u = clamp((z - 30) / 200, 0, 1)
  return (road.direction * 14 * (1 - Math.cos(u * Math.PI))) / 2
}
export function heading(road: Road, z: number) {
  return (centre(road, z + 0.1) - centre(road, z - 0.1)) / 0.2
}

export class Drive {
  road: Road
  readonly variant = Math.floor(Math.random() * 120)
  previous: { event: Encounter; lateral: number } | null = null
  metres = 0
  speed = 70 / 3.6
  lateral = 0
  steer = 0
  elapsed = 0
  outside = 0
  sight: Encounter | null = null
  sinceSight = 0
  done = false
  private remainder = 0
  constructor(
    road: Road = firstRoad,
    readonly trip?: Trip,
  ) {
    this.road = road
  }
  // Keep exactly one completed attempt. Every input and timer starts fresh.
  retry() {
    if (!this.done || !this.sight) throw new Error('Finish the drive before comparing attempts')
    const next = new Drive(this.road)
    next.previous = { event: { ...this.sight }, lateral: this.lateral }
    return next
  }
  get edge() {
    return !this.trip && Math.abs(this.lateral) > 1.05
  }
  get visibility() {
    return visibilityAt(this.road, this.metres)
  }
  get remaining() {
    return this.road.truck - this.metres
  }
  get braking() {
    return this.sight?.reaction != null
  }
  // A quick tap can begin and end between render frames.
  commitBrake() {
    if (this.sight && !this.braking && !this.done) this.sight.reaction = this.sinceSight
  }
  advance(seconds: number, input: Controls) {
    if (this.done) return
    this.remainder += seconds
    while (this.remainder + 1e-10 >= STEP && !this.done) {
      this.remainder -= STEP
      this.step(input)
    }
  }
  private step(input: Controls) {
    this.elapsed += STEP
    if (!this.sight) {
      const accel = input.brake ? -DECEL : input.gas ? 3.6 : 0
      const prev = this.speed
      this.speed = clamp(prev + STEP * accel, 0, 90 / 3.6)
      if (this.speed < 0.05 && input.brake) this.speed = 0
      const ds = (prev + this.speed) * 0.5 * STEP
      if (this.trip) {
        const x = this.trip.advance(this.metres, this.metres + ds)
        const turn = ds ? ((x - this.lateral) * 5) / ds : 0
        this.steer += (turn - this.steer) * STEP * 7
        this.lateral = x
      } else {
        // Light steering assist keeps the car following the road when the controls are released.
        this.steer += (Number(input.right) - Number(input.left) - this.steer) * STEP * 7
        const bend = heading(this.road, this.metres) * 0.4
        this.lateral = clamp(
          this.lateral + (this.steer * 0.24 - this.lateral * 0.042 - bend) * ds,
          -1.45,
          1.45,
        )
        if (this.edge) this.outside += STEP
      }
      this.metres += ds
      if (this.remaining <= this.road.visibility && this.speed > 0) {
        this.metres = this.road.truck - this.road.visibility
        this.sight = {
          speed: this.speed,
          visibility: this.road.visibility,
          reaction: input.brake ? 0 : null,
        }
        // Start timing on the frame that first draws the obstacle.
        this.remainder = 0
      }
      return
    }
    if (input.brake) this.commitBrake()
    this.sinceSight += STEP
    const run = stopping(this.sight)
    const frame = run.at(this.sinceSight)
    this.metres = this.road.truck - this.road.visibility + frame.metres
    this.speed = frame.speed
    this.done = this.sinceSight >= run.duration
  }
}
