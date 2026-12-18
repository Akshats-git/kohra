import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Drive, neutral, stopping } from '../src/game/drive'
import { Suspension } from '../src/scene/motion'

test('brake dive settles when coasting and a frozen frame cannot move the rig', () => {
  const drive = new Drive()
  const rig = new Suspension(drive)
  for (let i = 0; i < 30; i++) {
    drive.advance(1 / 60, { ...neutral(), brake: true })
    rig.view(0)
  }
  const stopped = rig.view(0)
  assert.ok(stopped.pitch < -0.02)
  assert.deepEqual(rig.view(0), stopped)
  for (let i = 0; i < 60; i++) {
    drive.advance(1 / 60, neutral())
    rig.view(0)
  }
  assert.ok(Math.abs(rig.view(0).pitch) < 0.001)
})

test('impact recoils once while the replay and bumper remain fixed', () => {
  const drive = new Drive()
  const rig = new Suspension(drive)
  while (!drive.done && drive.elapsed < 22) {
    drive.advance(1 / 60, neutral())
    rig.view(0)
  }
  assert.ok(drive.done && drive.sight)
  assert.ok(rig.view(0.08).pitch < -0.04)
  for (let i = 9; i <= 95; i++) rig.view(i / 100)
  assert.ok(Math.abs(rig.view(0.95).pitch) < 0.001)
  assert.equal(drive.speed, stopping(drive.sight).impact)
  assert.equal(drive.remaining, 0)
})
