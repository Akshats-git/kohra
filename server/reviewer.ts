import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { checkLine, debriefFacts, inspect, lessons, type Review } from '../src/game/review'
import type { Encounter } from '../src/game/drive'

type Facts = ReturnType<typeof inspect>
/** Returns the model's raw reply: a JSON object with `lesson` and `line`, or a bare lesson. */
type Ask = (facts: Facts, event: Encounter) => Promise<string | undefined>

function parse(reply: string | undefined) {
  const text = reply?.trim() ?? ''
  const json = /\{[\s\S]*\}/.exec(text)?.[0]
  if (json) {
    try {
      const { lesson, line } = JSON.parse(json)
      return { lesson: String(lesson ?? ''), line }
    } catch {
      return { lesson: '', line: undefined }
    }
  }
  return { lesson: text, line: undefined }
}

/**
 * The physics and the lesson are computed in code. A model may pick between two
 * applicable lessons and phrase one co-driver sentence. An invalid choice, a
 * number that isn't a computed fact, a timeout or an outage keep the deterministic result.
 */
export async function review(event: Encounter, ask?: Ask): Promise<Review> {
  const facts = inspect(event)
  if (ask) {
    try {
      const reply = parse(await ask(facts, event))
      const choice = facts.choices.find((c) => c === reply.lesson.trim())
      const lesson = facts.choices.length > 1 && choice ? choice : facts.lesson
      const line = checkLine(reply.line, event)
      if (line || lesson !== facts.lesson) return { source: 'bedrock', lesson, line }
    } catch {
      // A timeout, invalid reply or unavailable model must never change the simulation.
    }
  }
  return { source: 'lambda', lesson: facts.lesson }
}

const runtime = new BedrockRuntimeClient({ maxAttempts: 1 })
const system = `You are the friend in the passenger seat of Kohra, a fictional driving game set in Delhi's winter fog. After each drive you say one short, warm line to the driver.
Rules:
- One sentence, at most 24 words, casual Indian English. One light Hinglish word such as yaar or bhai is fine.
- Quote at most two numbers, and only numbers from the facts, written exactly as given.
- React to what happened, then point at the lesson focus. Never call a speed safe and never give real-world driving advice.
- Reply with JSON only: {"lesson": "<one of the choices>", "line": "<your sentence>"}`

async function ask({ choices, lesson }: Facts, event: Encounter) {
  const facts = { ...debriefFacts(event), lessonFocus: lessons[lesson], choices }
  const result = await runtime.send(
    new ConverseCommand({
      modelId: process.env.COACH_MODEL,
      system: [{ text: system }],
      messages: [{ role: 'user', content: [{ text: JSON.stringify(facts) }] }],
      inferenceConfig: { maxTokens: 120, temperature: 0.6 },
    }),
    { abortSignal: AbortSignal.timeout(3000) },
  )
  return result.output?.message?.content?.[0]?.text
}

// Each warm container may ask the model a bounded number of times per hour.
// The HTTP API also throttles requests, so a flood can't run up the bill.
let window = 0,
  used = 0
function allowance() {
  const hour = Math.floor(Date.now() / 3600000)
  if (hour !== window) {
    window = hour
    used = 0
  }
  return used++ < Number(process.env.COACH_HOURLY_LIMIT || 400)
}

type HttpEvent = {
  requestContext: { http: { method: string } }
  body?: string
  isBase64Encoded?: boolean
}
const reply = (statusCode: number, body: object) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
})

/** Invoked directly by the local server, or through API Gateway behind CloudFront at /api/review. */
export async function handler(event: Encounter | HttpEvent) {
  const coach = process.env.COACH_MODEL && allowance() ? ask : undefined
  if (!('requestContext' in event)) return review(event, coach)
  if (event.requestContext.http.method !== 'POST') return reply(405, {})
  let run: Encounter
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body ?? '', 'base64').toString()
      : (event.body ?? '')
    if (raw.length > 512) throw new Error('Too large')
    const { speed, visibility, reaction } = inspect(JSON.parse(raw)).data
    run = { speed, visibility, reaction }
  } catch {
    return reply(400, {})
  }
  return reply(200, await review(run, coach))
}
