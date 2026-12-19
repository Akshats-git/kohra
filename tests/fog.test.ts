import test from 'node:test'
import assert from 'node:assert/strict'
import { Drive, firstRoad, fog, forecastAt, visibilityAt, neutral, STEP } from '../src/game/drive'
import { callSummary, receivedCall, snapshot, validState } from '../src/net/protocol'

test('the first forecast reverses as the windscreen starts clearing', () => {
  const d = new Drive()
  assert.equal(visibilityAt(firstRoad, fog.entry), 120)
  assert.equal(visibilityAt(firstRoad, fog.first), 68)
  assert.equal(visibilityAt(firstRoad, fog.update), 68)
  d.metres = fog.update - 0.001
  assert.deepEqual(snapshot(d, 'drive'), {
    phase: 'drive',
    metres: 104,
    speed: 70,
    visibility: 68,
    limit: 68,
    dir: 1,
    seen: false,
    call: null,
    result: null,
    retry: false,
    previous: null,
  })
  d.metres = fog.update
  const clearing = snapshot(d, 'drive')
  assert.equal(clearing.limit, 40)
  assert.equal(clearing.seen, false)
  assert.equal(clearing.result, null)
  assert.ok(validState(clearing))
  assert.equal(visibilityAt(firstRoad, fog.gap), 120)
  assert.equal(visibilityAt(firstRoad, fog.return), 120)
  assert.equal(visibilityAt(firstRoad, fog.dense), 40)
})

test('both banks transition continuously and settle before the closest possible encounter', () => {
  for (const firstBank of [48, 76])
    for (const visibility of [32, 50]) {
      const road = { ...firstRoad, truck: 310, firstBank, visibility }
      assert.equal(forecastAt(road, 0), firstBank)
      assert.equal(forecastAt(road, fog.gap), visibility)
      for (let m = 1; m <= road.truck; m++) {
        const delta = visibilityAt(road, m) - visibilityAt(road, m - 1)
        assert.ok(Math.abs(delta) < 2.5)
        assert.ok(m > fog.update && m <= fog.gap ? delta >= 0 : delta <= 0)
      }
      const d = new Drive(road)
      while (!d.sight && d.elapsed < 20) d.advance(STEP, neutral())
      assert.equal(d.metres, road.truck - visibility)
      assert.equal(d.visibility, visibility)
      assert.equal(d.sight?.visibility, visibility)
    }
})

test('the first slowdown replaces a bend call and its lead excludes time spent braking', () => {
  const d = new Drive()
  d.advance(2, neutral())
  const bend = receivedCall(d, null, 'Bend right')
  d.advance(5, neutral())
  const slow = receivedCall(d, bend, 'Slow down')
  assert.equal(slow.text, 'Slow down')
  assert.deepEqual(callSummary(d, slow), { text: 'Slow down', speed: 70 })
  assert.equal(validState(snapshot(d, 'drive', { text: 'Slow down', speed: 70, lead: 2 })), false)
  d.advance(1, { ...neutral(), brake: true })
  assert.equal(receivedCall(d, slow, 'Fog ahead'), slow)
  assert.equal(receivedCall(d, slow, 'Slow down'), slow)
  while (!d.sight && d.elapsed < 30) d.advance(STEP, neutral())
  assert.ok(d.sight)
  const lead = d.elapsed - slow.at
  d.advance(1, neutral())
  d.commitBrake()
  d.advance(5, neutral())
  assert.ok(d.done)
  const logged = callSummary(d, slow)!
  assert.ok(Math.abs(logged.lead! - lead) < 1e-8)
  assert.ok(validState(snapshot(d, 'result', logged)))
  for (const invalid of [NaN, Infinity, -1]) {
    assert.equal(validState(snapshot(d, 'result', { ...logged, lead: invalid })), false)
  }
  assert.equal(snapshot(d.retry(), 'ready').call, null)
})
