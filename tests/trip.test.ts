import test from 'node:test'
import assert from 'node:assert/strict'
import { Drive, neutral } from '../src/game/drive'
import { Trip, gateAt, gates, hazards, routeCall, score, toLock } from '../src/game/trip'
import { snapshot, validState, validWarning } from '../src/net/protocol'

test('lane commits are independent and a late change still lands under the chosen sign', () => {
  const t = new Trip()
  assert.ok(t.choose(0, 1))
  assert.equal(t.advance(0, 15), 1.85)
  assert.ok(t.choose(15, 0))
  assert.equal(t.advance(15, 45), 0)
  assert.ok(t.choose(85.99, 1))
  assert.equal(t.advance(85.99, 86), t.advance(86, 86))
  assert.ok(!t.choose(86, 0))
  assert.equal(t.advance(86, 116), 3.7)
  assert.equal(t.marks[0], t.gates[0].take === 1 ? 1 : -1)
  assert.equal(t.pick(1), null)
  t.advance(116, 232)
  assert.equal(t.marks[1], 0)
  assert.ok(!t.choose(232, 1))
})

test('take and avoid clues, three different hazards, a perfect trip and a fresh rematch', () => {
  let t = new Trip()
  for (let leg = 0; leg < 3; leg++) {
    assert.equal(t.leg, leg)
    assert.equal(t.gates.filter((g) => g.avoid).length, Number(leg > 0))
    const d = new Drive(t.road, t)
    d.speed = 12
    const deck = t.gates.flatMap((g) => g.signs)
    assert.equal(new Set(deck).size, 4)
    while (!d.done) {
      const view = snapshot(d, 'drive')
      assert.ok(validState(view))
      const i = gateAt(d.metres)
      if (i >= 0 && toLock(i, d.metres) > 0 && t.pick(i) === null) {
        const { clue, avoid } = view.trip!
        const lane = t.gates[i].signs.findIndex((sign) => (sign === clue) !== avoid)
        assert.ok(lane === 0 || lane === 1)
        assert.ok(t.choose(d.metres, lane))
        assert.ok(validWarning(routeCall(view.trip), view.trip))
        assert.ok(!validWarning(routeCall(view.trip)))
      }
      if (d.sight) d.commitBrake()
      d.advance(0.1, neutral())
    }
    const result = snapshot(d, 'result', { text: 'Slow down', speed: 70, lead: 12.34567891011 })
    assert.ok(validState(result))
    assert.equal(d.outside, 0)
    assert.equal(score(result.trip!.history), (leg + 1) * 4)
    assert.ok(
      JSON.stringify({ type: 'state', seq: Number.MAX_SAFE_INTEGER, data: result }).length < 1024,
    )
    if (leg === 2)
      assert.deepEqual(new Set(result.trip!.history.map((s) => s.hazard)), new Set(hazards))
    t = t.next(d.sight!)
  }
  assert.equal(t.leg, 0)
  assert.equal(t.best, 12)
  assert.deepEqual(t.marks, [0, 0])
})

test('no upcoming obstacles or answers on the phone, invalid road trip states are rejected', () => {
  const t = new Trip()
  const d = new Drive(t.road, t)
  const s = snapshot(d, 'drive')
  assert.deepEqual(Object.keys(s.trip!).sort(), [
    'avoid',
    'best',
    'clue',
    'history',
    'leg',
    'marks',
  ])
  assert.ok(!JSON.stringify(s).includes(t.hazard))
  for (const change of [
    { leg: 1 },
    { marks: [2, 1] },
    { history: [null] },
    { clue: null },
    { clue: 'fake' },
    { best: -1 },
  ]) {
    assert.ok(!validState({ ...s, trip: { ...s.trip!, ...change } as typeof s.trip }))
  }
  d.metres = gates[0] - 1
  const locked = snapshot(d, 'pause')
  assert.equal(locked.trip!.clue, null)
  assert.ok(validState(locked))
  assert.ok(!validState({ ...locked, trip: s.trip }))
})
