import { DECEL, stopping, toKmh, type Encounter } from './drive.ts'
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
export type Review = {
  lesson: Lesson
  source: 'local' | 'lambda' | 'bedrock'
  /** One co-driver sentence written by Amazon Bedrock, checked by `checkLine`. */
  line?: string
}

const round = (x: number, places: number) => Number(x.toFixed(places))
/** The only numbers a generated debrief may quote, computed from the recorded run. */
export function debriefFacts(event: Encounter) {
  const run = stopping(event)
  const braked = event.reaction !== null
  return {
    outcome: run.hit ? 'collision' : 'stopped',
    entryKmh: Math.round(toKmh(event.speed)),
    visibilityM: event.visibility,
    brakeDelayS: braked ? round(event.reaction!, 2) : null,
    travelledBeforeBrakingM: braked ? round(event.speed * event.reaction!, 1) : null,
    stopNeededM: braked ? round(run.needed, 1) : null,
    clearanceM: run.hit ? null : round(run.margin, 1),
    impactKmh: run.hit ? Math.round(toKmh(run.impact)) : null,
  }
}
/**
 * Accept a generated sentence only if it is short, plain text and every number
 * in it matches a computed fact at the precision written. The model can phrase
 * the debrief; it cannot invent a distance, a speed or a delay.
 */
export function checkLine(line: unknown, event: Encounter) {
  if (typeof line !== 'string') return undefined
  const text = line.trim().replace(/^["“”']+|["“”']+$/g, '')
  if (text.length < 8 || text.length > 200 || /[\n\r<>{}[\]`]|https?:|www\./i.test(text))
    return undefined
  const facts = Object.values(debriefFacts(event)).filter((v) => typeof v === 'number')
  for (const token of text.match(/\d+(?:\.\d+)?/g) ?? []) {
    const places = token.split('.')[1]?.length ?? 0
    if (!facts.some((f) => round(f, places) === Number(token))) return undefined
  }
  return text
}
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
    !!r &&
    ['bedrock', 'lambda', 'local'].includes(r.source) &&
    inspect(event).choices.includes(r.lesson) &&
    (r.line === undefined || checkLine(r.line, event) === r.line)
  )
}
