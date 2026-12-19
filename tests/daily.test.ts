import assert from 'node:assert/strict'
import test from 'node:test'
import { dailyRoute, delhiDay, standing } from '../src/game/daily'
import { isRoute } from '../src/game/trip'

test('the route changes at Delhi midnight and cycles through every postcard', () => {
  const midnight = Date.parse('2026-12-20T00:00:00+05:30')
  assert.equal(delhiDay(midnight - 1) + 1, delhiDay(midnight))
  assert.equal(dailyRoute(midnight), dailyRoute(midnight + 86399999))
  const codes = new Set()
  for (let i = 0; i < 67600; i++) {
    const route = dailyRoute(midnight + i * 86400000)
    assert.ok(isRoute(route))
    codes.add(route)
  }
  assert.equal(codes.size, 67600)
})

test('standings show tied places and never break ties with approach speed', () => {
  assert.deepEqual(standing('DL44', 5, [1, 0, 0, 1, 0, 3, 0, 2, 0, 0, 0, 0, 0]), {
    route: 'DL44',
    rank: 3,
    tied: 3,
    total: 7,
    best: 7,
  })
})
