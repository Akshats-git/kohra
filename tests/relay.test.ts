import test from 'node:test'
import assert from 'node:assert/strict'
import { MemoryStore } from '../server/relay/core'
import { harness, room, scenarios } from './relay-scenarios'

scenarios('memory', () => new MemoryStore())
test('memory: the local relay caps open rooms', async () => {
  const h = harness(new MemoryStore(1))
  await room(h)
  const extra = h.id('extra')
  await h.relay.connect(extra)
  await h.send(extra, { type: 'host' })
  assert.deepEqual(h.take(extra), [{ type: 'error', message: 'Room limit reached.' }])
})
