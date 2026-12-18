import { test } from 'node:test'
import assert from 'node:assert/strict'
import { review } from '../server/reviewer'
import { inspect } from '../src/game/review'
const example = { speed: 19, visibility: 42, reaction: 1 }
test('a model can choose an applicable lesson, never change physics', async () => {
  assert.deepEqual(await review(example, async () => 'delay'), {
    lesson: 'delay',
    source: 'bedrock',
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
test('simple cases do not call a model', async () => {
  let called = false
  const result = await review({ ...example, reaction: null }, async () => {
    called = true
    return 'delay'
  })
  assert.equal(result.lesson, 'missed')
  assert.equal(called, false)
})
test('reject invalid events and strip extra fields', () => {
  assert.throws(() => inspect({ ...example, reaction: -1 }))
  assert.throws(() => inspect({ ...example, speed: 0 }))
  const payload = { ...example, extra: 'untrusted' }
  assert.equal('extra' in inspect(payload).data, false)
})
