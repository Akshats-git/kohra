import test from 'node:test'
import assert from 'node:assert/strict'
import { Drive, neutral, stopping } from '../src/game/drive'
import { brakeLabel } from '../src/game/comparison'
import { snapshot, validReplay, validState } from '../src/net/protocol'

function run(drive: Drive, brake: boolean) {
  for (let i = 0; i < 600 && !drive.done; i++) {
    drive.advance(0.1, { ...neutral(), brake: brake && (i < 11 || drive.sinceSight >= 0.8) })
  }
  assert.ok(drive.done && drive.sight)
  return drive.sight
}

test('second chance resets the car, preserves the road and keeps only the most recent result', () => {
  const first = new Drive({ truck: 376, visibility: 36, direction: -1 })
  assert.throws(() => first.retry())
  const missed = run(first, false)
  assert.equal(brakeLabel(missed), 'No brake')
  assert.ok(stopping(missed).hit)
  const retry = first.retry()
  assert.deepEqual(retry.road, first.road)
  assert.equal(retry.previous?.lateral, first.lateral)
  assert.equal(retry.metres, 0)
  assert.equal(retry.elapsed, 0)
  assert.equal(retry.speed, 70 / 3.6)
  assert.equal(retry.sight, null)
  const stopped = run(retry, true)
  assert.ok(!stopping(stopped).hit)
  assert.deepEqual(retry.previous?.event, missed)
  assert.equal(stopped.visibility, missed.visibility)
  assert.equal(retry.retry().previous?.event.reaction, stopped.reaction)
})

test('only the results share both attempts, and only from the same visibility', () => {
  const drive = new Drive()
  run(drive, false)
  const second = drive.retry()
  for (const phase of ['ready', 'drive', 'pause'] as const) {
    const current = snapshot(second, phase)
    assert.ok(validState(current))
    assert.equal(current.previous, null)
    assert.equal('truck' in current, false)
    assert.equal(validState({ ...current, previous: drive.sight }), false)
  }
  run(second, true)
  const pair = snapshot(second, 'result')
  assert.ok(validState(pair))
  assert.deepEqual(pair.previous, drive.sight)
  assert.ok(!validState({ ...pair, previous: null }))
  const different = { ...drive.sight!, visibility: 32 }
  assert.ok(!validState({ ...pair, previous: different }))
  const selection = { mode: 'previous' } as const
  assert.ok(validReplay(selection, pair.result, pair.previous))
  assert.ok(!validReplay(selection, pair.result, different))
  assert.ok(!validReplay(selection, pair.result))
  assert.ok(!validReplay(selection, null, pair.previous))
})
