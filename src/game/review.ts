import { DECEL, stopping, type Encounter } from './drive.ts'
import { isEncounter } from '../net/protocol.ts'

export type Lesson = 'missed' | 'entry' | 'delay' | 'close' | 'clear'
export const lessons: Record<Lesson, string> = {
  missed: 'There was no brake input. On the next run, tap brake as soon as the truck appears.',
  entry:
    'At that entry speed even immediate braking left little room. Slow down before the fog thickens.',
  delay: 'The car kept moving before you braked. Try entering the fog slower and braking earlier.',
  close: 'That stop used almost all the visible road. Try leaving more space on the next run.',
  clear:
    'You stopped with room to spare. Try the same brake timing at a higher speed in the replay.',
}
export type Review = { lesson: Lesson; source: 'local' | 'lambda' | 'bedrock' }
export function inspect(input: Encounter) {
  if (!isEncounter(input)) throw new Error('Invalid replay')
  // Rebuild only the three numeric fields. Never send arbitrary client text to a model.
  const { speed, visibility, reaction } = input
  const run = stopping({ speed, visibility, reaction })
  const windowSeconds = (visibility - (speed * speed) / (2 * DECEL)) / speed
  const lesson: Lesson =
    reaction === null
      ? 'missed'
      : run.hit
        ? windowSeconds < 0.4
          ? 'entry'
          : 'delay'
        : run.margin < 4
          ? 'close'
          : 'clear'
  const choices: Lesson[] = [lesson]
  if (lesson === 'entry' && windowSeconds > 0.15 && reaction !== null && reaction > windowSeconds)
    choices.push('delay')
  if (lesson === 'delay' && windowSeconds < 0.8) choices.push('entry')
  return {
    lesson,
    choices,
    data: { speed, visibility, reaction, windowSeconds, collision: run.hit },
  }
}
export function checkedReview(r: Review, event: Encounter) {
  return (
    r &&
    ['bedrock', 'lambda', 'local'].includes(r.source) &&
    inspect(event).choices.includes(r.lesson)
  )
}
