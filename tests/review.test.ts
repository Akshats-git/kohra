import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handler, review } from '../server/reviewer'
import { checkLine, checkedReview, debriefFacts, inspect } from '../src/game/review'
const example = { speed: 19, visibility: 42, reaction: 1 }
test('a model can choose an applicable lesson, never change physics', async () => {
  assert.deepEqual(await review(example, async () => 'delay'), {
    lesson: 'delay',
    source: 'bedrock',
    line: undefined,
  })
  assert.deepEqual(await review(example, async () => 'clear'), {
    lesson: 'entry',
    source: 'lambda',
  })
  assert.deepEqual(
    await review(example, async () => {
      throw new Error()
    }),
    { lesson: 'entry', source: 'lambda' },
  )
})
test('simple cases keep their lesson even when the model disagrees', async () => {
  const missed = { ...example, reaction: null }
  const result = await review(missed, async () => '{"lesson":"delay","line":"Yaar, brake laga!"}')
  assert.deepEqual(result, { lesson: 'missed', source: 'bedrock', line: 'Yaar, brake laga!' })
})
test('a generated line may quote computed facts only', async () => {
  const facts = debriefFacts(example)
  assert.equal(facts.entryKmh, 68)
  assert.equal(facts.stopNeededM, 55.1)
  const honest = 'Bhai, 68 km/h with 42 m of fog left no room after a 1.00 s delay.'
  assert.equal(checkLine(honest, example), honest)
  assert.equal(checkLine('“Only 55 m to stop, yaar.”', example), 'Only 55 m to stop, yaar.')
  for (const bad of [
    'At 40 km/h you would have stopped, yaar.',
    'Close call at 68 km/h.\nTry again.',
    'See https://example.com for tips',
    'ok',
    'x'.repeat(201),
  ])
    assert.equal(checkLine(bad, example), undefined, bad)
  const invented = await review(example, async () =>
    JSON.stringify({ lesson: 'entry', line: 'You needed 90 m, bhai.' }),
  )
  assert.deepEqual(invented, { lesson: 'entry', source: 'lambda' })
  assert.equal(
    checkedReview({ lesson: 'entry', source: 'bedrock', line: 'Slow at 12 km/h' }, example),
    false,
  )
})
test('the HTTP route validates telemetry and never echoes extra fields', async () => {
  const http = (body: string, method = 'POST') =>
    handler({ requestContext: { http: { method } }, body }) as Promise<{
      statusCode: number
      body: string
    }>
  const ok = await http(JSON.stringify({ ...example, name: 'Asha' }))
  assert.equal(ok.statusCode, 200)
  assert.deepEqual(JSON.parse(ok.body), { lesson: 'entry', source: 'lambda' })
  assert.equal((await http('{"speed":-3,"visibility":40,"reaction":1}')).statusCode, 400)
  assert.equal((await http('not json')).statusCode, 400)
  assert.equal((await http('{}', 'GET')).statusCode, 405)
})
test('reject invalid events and strip extra fields', () => {
  assert.throws(() => inspect({ ...example, reaction: -1 }))
  assert.throws(() => inspect({ ...example, speed: 0 }))
  const payload = { ...example, extra: 'untrusted' }
  assert.equal('extra' in inspect(payload).data, false)
})
