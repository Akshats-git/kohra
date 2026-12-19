import { comparisonSpeed } from './comparison.ts'
import { DECEL, toKmh, type Encounter } from './drive.ts'
import type { Callout } from '../net/protocol.ts'

// Choose a close stop or near miss. Solve v*t + v²/(2a) = visibility,
// then sample on either side, excluding speeds already on the results screen.
// Use exactly the delay printed in the question so both players can check it.
export function challenge(
  event: Encounter,
  previous: Encounter | null,
  call: Callout | null,
  variant: number,
) {
  const { visibility } = event
  const assumed = event.reaction === null || event.reaction > 4
  const reaction = assumed ? 1 : Number(event.reaction!.toFixed(2))
  const lost = reaction * DECEL
  const threshold = toKmh(Math.sqrt(lost * lost + 2 * DECEL * visibility) - lost)
  const shown = [Math.round(toKmh(event.speed)), comparisonSpeed(event, call)]
  if (previous) shown.push(Math.round(toKmh(previous.speed)))
  const sign = variant % 2 ? -1 : 1
  const options = Array.from(
    { length: 6 },
    (_, i) => Math.round(threshold) + sign * (i + 1),
  ).filter((speed) => !shown.includes(speed))
  const kmh = options[Math.floor(variant / 2) % options.length]
  return { kmh, assumed, test: { speed: kmh / 3.6, visibility, reaction } }
}
