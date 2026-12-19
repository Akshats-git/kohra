import type { Connect } from 'vite'
import { checkedReview, inspect } from '../src/game/review.ts'
import type { Encounter } from '../src/game/drive.ts'

/** Optional private Lambda. The browser never receives the local profile or AWS credentials. */
export function reviewRoute(): Connect.NextHandleFunction {
  const arn = process.env.KOHRA_REVIEW_ARN
  let allowance = 100
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    if (
      req.method !== 'POST' ||
      req.headers['content-type'] !== 'application/json' ||
      !req.headers.host ||
      !['https://', 'http://'].some((p) => req.headers.origin === p + req.headers.host)
    ) {
      res.statusCode = 403
      res.end('{}')
      return
    }
    let payload: Encounter
    try {
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > 512) throw new Error()
      }
      const { speed, visibility, reaction } = inspect(JSON.parse(body)).data
      payload = { speed, visibility, reaction }
    } catch {
      res.statusCode = 400
      res.end('{}')
      return
    }
    const local = () =>
      res.end(JSON.stringify({ source: 'local', lesson: inspect(payload).lesson }))
    if (!arn || allowance <= 0) {
      local()
      return
    }
    const match = /^arn:aws:lambda:([a-z0-9-]+):[0-9]{12}:function:kohra-review$/.exec(arn)
    if (!match) {
      local()
      return
    }
    allowance--
    try {
      const { LambdaClient, InvokeCommand } = await import('@aws-sdk/client-lambda')
      const client = new LambdaClient({ profile: 'kohra', region: match[1], maxAttempts: 1 })
      try {
        const result = await client.send(
          new InvokeCommand({
            FunctionName: arn,
            Payload: Buffer.from(JSON.stringify(payload)),
          }),
          { abortSignal: AbortSignal.timeout(3900) },
        )
        if (!result.FunctionError && result.Payload) {
          const parsed = JSON.parse(new TextDecoder().decode(result.Payload))
          if (checkedReview(parsed, payload)) {
            const { lesson, source, line } = parsed
            res.end(JSON.stringify({ lesson, source, line }))
            return
          }
        }
      } finally {
        client.destroy()
      }
    } catch {
      console.warn('Kohra review unavailable. Using local feedback.')
    }
    local()
  }
}
