import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { inspect, type Review } from '../src/game/review'
import type { Encounter } from '../src/game/drive'

type Facts = ReturnType<typeof inspect>
type PickLesson = (facts: Facts) => Promise<string | undefined>
export async function review(event: Encounter, choose?: PickLesson): Promise<Review> {
  const facts = inspect(event)
  if (choose && facts.choices.length > 1) {
    try {
      const answer = (await choose(facts))?.trim()
      const match = facts.choices.find((c) => c === answer)
      if (match) return { source: 'bedrock', lesson: match }
    } catch {
      // A timeout, invalid reply or unavailable model must never change the simulation.
    }
  }
  return { source: 'lambda', lesson: facts.lesson }
}

const runtime = new BedrockRuntimeClient({ maxAttempts: 1 })
async function choose({ data, choices }: Facts) {
  const result = await runtime.send(
    new ConverseCommand({
      modelId: process.env.COACH_MODEL,
      messages: [
        {
          role: 'user',
          content: [
            {
              text:
                'Choose the most useful coaching emphasis for this simulated fog game. Speed in m/s, visibility in m, reaction in seconds. windowSeconds is the latest possible brake time. Choose entry when even fast reactions would be marginal, delay when late input dominates. Return only one word from ' +
                choices.join(', ') +
                '. ' +
                JSON.stringify(data),
            },
          ],
        },
      ],
      inferenceConfig: { maxTokens: 12, temperature: 0 },
    }),
    { abortSignal: AbortSignal.timeout(2200) },
  )
  return result.output?.message?.content?.[0]?.text
}
export const handler = (event: Encounter) =>
  review(event, process.env.COACH_MODEL ? choose : undefined)
