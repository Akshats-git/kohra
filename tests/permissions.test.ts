import test from 'node:test'
import assert from 'node:assert/strict'
import { authorize } from '../server/permissions'
import { validReplay, type Phase } from '../src/net/protocol'

const seats = { driver: 'd', guide: 'g' }
const phases: Phase[] = ['menu', 'ready', 'drive', 'pause', 'result']
test('Cedar grants telemetry only to this room’s driver', () => {
  for (const phase of phases) {
    for (const seen of [false, true]) {
      const context = { phase, seen }
      assert.equal(authorize('1', seats, 'd', 'state', context), 'driver-telemetry')
      for (const sender of ['g', 'outsider'])
        assert.equal(authorize('1', seats, sender, 'state', context), null)
    }
  }
})

test('Cedar switches navigator permissions at sight and at the debrief', () => {
  for (const phase of phases) {
    for (const seen of [false, true]) {
      for (const sender of ['d', 'g', 'outsider']) {
        const context = { phase, seen }
        assert.equal(
          authorize('1', seats, sender, 'predict', context),
          sender !== 'outsider' && phase === 'result' ? 'blind-prediction' : null,
        )
        assert.equal(
          authorize('1', seats, sender, 'check', context),
          sender === 'g' && phase === 'menu' ? 'radio-check' : null,
        )
        assert.equal(
          authorize('1', seats, sender, 'warning', context),
          sender === 'g' && phase === 'drive' && !seen ? 'early-warning' : null,
        )
        assert.equal(
          authorize('1', seats, sender, 'compare', context),
          sender === 'g' && phase === 'result' ? 'post-drive-comparison' : null,
        )
      }
    }
  }
})

test('a former navigator loses permission when the seat changes hands', () => {
  const ctx = { phase: 'drive', seen: false } as const
  for (const guide of [undefined, 'replacement']) {
    assert.equal(authorize('1', { driver: 'd', guide }, 'g', 'warning', ctx), null)
    assert.equal(authorize('1', { driver: 'd', guide }, 'd', 'state', ctx), 'driver-telemetry')
  }
})

test('only a missing brake can be replaced on the comparison car', () => {
  const run = { speed: 15, visibility: 40, reaction: 0.9 }
  for (const speed of [0, 4, 25.5, 101, Infinity])
    assert.equal(validReplay({ mode: 'speed', speed, hypothesis: false }, run), false)
  const request = { mode: 'speed', speed: 70, hypothesis: true } as const
  assert.equal(validReplay(request, run), false)
  assert.equal(validReplay(request, null), false)
  assert.equal(validReplay(request, { ...run, reaction: null }), true)
  assert.equal(validReplay({ ...request, hypothesis: false }, run), true)
})
