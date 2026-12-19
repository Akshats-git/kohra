import { clamp, stopping, toKmh, type Encounter } from './drive.ts'
import type { Callout } from '../net/protocol.ts'

// A fixed hypothetical delay makes speed changes comparable on the navigator's screen.
export function previewStop(kmh: number, visibility: number) {
  if (kmh === 0) return { needed: 0, margin: visibility }
  const { needed } = stopping({ speed: kmh / 3.6, visibility, reaction: 1 })
  return { needed, margin: visibility - needed }
}

export function comparisonSpeed(event: Encounter, call: Callout | null) {
  const kmh = Math.round(toKmh(event.speed))
  if (call && call.speed >= 5 && call.speed !== kmh) return call.speed
  return clamp(kmh + (stopping(event).hit ? -20 : 20), 5, 100)
}

// Both cameras start at the same sight line and stop at contact or rest.
// Scrubbing evaluates the original equations directly and never advances Drive.
export function replayView(event: Encounter, time: number) {
  const run = stopping(event)
  const position = run.at(time)
  const done = time >= run.duration
  return {
    entry: Math.round(toKmh(event.speed)),
    speed: Math.round(toKmh(position.speed)),
    gap: Math.max(0, event.visibility - position.metres),
    status: done
      ? run.hit
        ? 'Impact'
        : 'Stopped'
      : event.reaction !== null && time >= event.reaction
        ? 'Braking'
        : 'Coasting',
    done,
    hit: done && run.hit,
  }
}
export type ReplayView = ReturnType<typeof replayView>
export type SplitFrame = { time: number; recordedPair: boolean; views: [ReplayView, ReplayView] }

export function brakeLabel(event: Encounter) {
  if (event.reaction === null) return 'No brake'
  if (event.reaction === 0) return 'Immediate brake'
  return event.reaction.toFixed(2) + ' s delay'
}
