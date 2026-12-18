import { test } from 'node:test'
import assert from 'node:assert/strict'
import { comparisonSpeed, previewStop } from '../src/game/comparison'
import { Drive, neutral, stopping } from '../src/game/drive'
import { snapshot, validState, type Callout } from '../src/net/protocol'

const call: Callout = { text: 'Slow down', speed: 70 }
const event = { speed: 50 / 3.6, visibility: 40, reaction: 1 }

test('fog estimate and the replay agree at the speed of the first warning', () => {
  const speed = comparisonSpeed(event, call)
  assert.equal(speed, 70)
  const before = previewStop(speed, event.visibility)
  const after = previewStop(50, event.visibility)
  assert.equal(before.margin.toFixed(1), '-17.3')
  assert.equal(after.margin.toFixed(1), '6.8')
  assert.equal(after.needed, stopping(event).needed)
  assert.deepEqual(previewStop(0, 40), { needed: 0, margin: 40 })
  assert.equal(stopping({ ...event, speed: speed / 3.6 }).hit, true)
  assert.equal(stopping(event).hit, false)
})

test('keep comparison adjustable after no change, no call or a call while stationary', () => {
  assert.equal(comparisonSpeed(event, { ...call, speed: 50 }), 70)
  assert.equal(comparisonSpeed(event, { ...call, speed: 0 }), 70)
  assert.equal(comparisonSpeed({ ...event, reaction: null }, null), 30)
})

test('room keeps the call out of the review payload and the truck off the map', () => {
  const d = new Drive()
  const visible = snapshot(d, 'drive', call)
  assert.equal(visible.seen, false)
  assert.equal('truck' in visible, false)
  assert.equal(visible.result, null)
  assert.ok(validState(visible))
  assert.ok(!validState({ ...visible, call: { ...call, speed: 111 } }))
  assert.ok(!validState({ ...visible, call: { ...call, text: 'other' as Callout['text'] } }))
  for (let i = 0; i < 1500 && !d.done; i++) d.advance(1 / 60, neutral())
  const result = snapshot(d, 'result', call)
  assert.ok(validState(result))
  assert.deepEqual(result.call, call)
  assert.deepEqual(Object.keys(result.result!).sort(), ['reaction', 'speed', 'visibility'])
  assert.equal(result.speed, 0)
  assert.equal(snapshot(new Drive(), 'ready').call, null)
})
