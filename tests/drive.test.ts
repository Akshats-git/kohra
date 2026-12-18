import assert from 'node:assert/strict'
import test from 'node:test'
import { Drive, neutral, STEP, stopping, toKmh } from '../src/game/drive'

const example = { speed: 70 / 3.6, visibility: 40, reaction: 1 }
test('a brief brake tap between frames is kept and cannot be overwritten', () => {
  const d = new Drive()
  while (!d.sight && d.elapsed < 25) d.advance(1 / 60, neutral())
  assert.ok(d.sight)
  d.advance(0.45, neutral())
  d.commitBrake()
  d.advance(0.35, neutral())
  d.commitBrake()
  d.advance(4, neutral())
  assert.ok(d.done)
  assert.ok(Math.abs(d.sight.reaction! - 0.45) < STEP)
})
test('changing only entry speed reverses the example outcome', () => {
  const fast = stopping(example)
  const slow = stopping({ ...example, speed: 50 / 3.6 })
  assert.equal(fast.hit, true)
  assert.equal(fast.needed.toFixed(1), '57.3')
  assert.equal(toKmh(fast.impact).toFixed(1), '47.3')
  assert.equal(slow.hit, false)
  assert.equal(slow.margin.toFixed(1), '6.8')
  assert.equal(slow.at(20).speed, 0)
})
test('no input and late input both hit at cruising speed', () => {
  for (const reaction of [null, 4]) {
    const run = stopping({ ...example, reaction })
    assert.equal(run.impact, example.speed)
    assert.equal(run.at(10).metres, 40)
  }
})
test('the exact boundary is a zero clearance stop', () => {
  const run = stopping({ speed: 20, visibility: 40, reaction: 0 })
  assert.equal(run.hit, false)
  assert.equal(run.margin, 0)
  assert.equal(run.at(4).metres, 40)
})
test('a car stopped before sight can resume', () => {
  const d = new Drive()
  d.advance(6, { ...neutral(), brake: true })
  assert.equal(d.speed, 0)
  assert.equal(d.done, false)
  for (let i = 0; i < 40 * 30; i++) d.advance(1 / 30, { ...neutral(), gas: true })
  assert.equal(d.done, true)
  assert.equal(d.sight?.reaction, null)
})
test('braking at sight works and the measured delay is shared across refresh rates', () => {
  for (const fps of [30, 60, 120]) {
    const d = new Drive()
    for (let i = 0; !d.sight && i < 30 * fps; i++) d.advance(1 / fps, neutral())
    assert.ok(d.sight)
    assert.equal(d.remaining, 40)
    d.advance(1, neutral())
    d.advance(4, { ...neutral(), brake: true })
    assert.ok(d.done && Math.abs(d.sight.reaction! - 1) < STEP)
    assert.ok(Math.abs(d.remaining) < 0.00001)
    assert.equal(toKmh(d.speed).toFixed(1), '47.3')
  }
})
test('a held brake persists after the hazard appears', () => {
  const d = new Drive()
  d.advance(15.8, neutral())
  d.advance(0.4, { ...neutral(), brake: true })
  d.advance(6, neutral())
  assert.equal(d.sight?.reaction, 0)
  assert.ok(d.done && d.remaining > 0)
})
