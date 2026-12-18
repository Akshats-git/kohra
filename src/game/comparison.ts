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
