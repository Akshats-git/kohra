import { test } from 'node:test'
import assert from 'node:assert/strict'
import { passingSound, trafficPosition } from '../src/game/traffic'
import { fog } from '../src/game/drive'

test('opposing traffic clears even the earliest truck sighting at maximum speed', () => {
  const elapsed = fog.dense / 25
  for (const van of [true, false]) assert.ok(trafficPosition(van, elapsed) + 6 < fog.dense)
  assert.equal(passingSound(fog.dense, elapsed, 25).gain, 0)
})
test('passing sound peaks on the right and drops in pitch as the vehicle passes', () => {
  const m = trafficPosition(false, 2)
  const [before, beside, after] = [-25, 0, 25].map((offset) => passingSound(m + offset, 2, 17))
  assert.ok(before.frequency > beside.frequency && beside.frequency > after.frequency)
  assert.ok(beside.pan > before.pan && beside.pan < 1)
  assert.ok(beside.gain > after.gain)
  assert.equal(passingSound(0, 0, 0).gain, 0)
})
