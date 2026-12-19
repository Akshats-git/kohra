import { Trip, routeCall } from '../src/game/trip'
import test from 'node:test'
import assert from 'node:assert/strict'
import { localCedar } from '../server/permissions'
import { Relay, type Gateway, type RoomStore } from '../server/relay/core'
import { Drive, neutral } from '../src/game/drive'
import { snapshot, type FromServer } from '../src/net/protocol'

/**
 * Shared room scenarios. They run against the in-memory store and, when
 * KOHRA_DYNAMO_ENDPOINT points at DynamoDB Local, against the DynamoDB store
 * the AWS Lambda relay uses.
 */
export function harness(store: RoomStore) {
  const inbox = new Map<string, FromServer[]>()
  const closed = new Set<string>()
  const gateway: Gateway = {
    async send(id, event) {
      inbox.set(id, [...(inbox.get(id) ?? []), event])
    },
    async close(id) {
      closed.add(id)
    },
  }
  let clock = 1_000_000
  const relay = new Relay(store, gateway, localCedar, { now: () => clock })
  const tag = Math.random().toString(36).slice(2, 8)
  return {
    relay,
    closed,
    tick: (ms: number) => (clock += ms),
    id: (name: string) => name + '-' + tag,
    take(id: string) {
      const events = inbox.get(id) ?? []
      inbox.delete(id)
      return events
    },
    send: (id: string, body: object) => relay.message(id, JSON.stringify(body)),
  }
}

export async function room(h: ReturnType<typeof harness>) {
  const driver = h.id('driver'),
    guide = h.id('guide')
  await h.relay.connect(driver)
  await h.relay.connect(guide)
  await h.send(driver, { type: 'host' })
  const hosted = h.take(driver)[0]
  assert.equal(hosted.type, 'room')
  const code = hosted.type === 'room' ? hosted.code : ''
  assert.match(code, /^\d{6}$/)
  await h.send(guide, { type: 'join', code })
  return { driver, guide, code }
}

function finished() {
  const d = new Drive()
  for (let i = 0; i < 900 && !d.done; i++) d.advance(0.05, neutral())
  return d
}

export function scenarios(name: string, store: () => RoomStore) {
  test(
    name + ': three approved legs count once per trip across rooms and reset at midnight',
    async () => {
      const db = store()
      async function complete(bad: boolean, day = 0, skip = false) {
        const h = harness(db)
        const { driver, guide } = await room(h)
        h.tick(day * 86400000)
        let t = new Trip([], 0, 'KM08'),
          seq = 0
        for (let leg = 0; leg < 3; leg++) {
          const d = new Drive(t.road, t)
          d.speed = 12
          if (!bad) t.choose(0, t.gates[0].take)
          if (!skip || leg === 2) {
            await h.send(driver, { type: 'state', seq: ++seq, data: snapshot(d, 'drive') })
            while (!d.done) {
              d.advance(0.1, neutral())
              if (d.sight) d.commitBrake()
            }
            h.tick(200)
            const data = snapshot(d, 'result')
            const message = { type: 'state', seq: ++seq, data }
            await Promise.all([h.send(driver, message), h.send(driver, message)])
            if (leg < 2) t = t.next(d.sight!)
          } else t = t.next({ speed: 12, visibility: t.road.visibility, reaction: 0 })
        }
        const results = h.take(driver).filter((m) => m.type === 'standing')
        assert.deepEqual(
          h.take(guide).filter((m) => m.type === 'standing'),
          results,
        )
        assert.equal(results.length, skip ? 0 : 1)
        return results[0]?.data
      }
      await complete(false, 0, true)
      assert.deepEqual(await complete(false), {
        route: 'KM08',
        rank: 1,
        tied: 1,
        total: 1,
        best: 9,
      })
      assert.deepEqual(await complete(true), { route: 'KM08', rank: 2, tied: 1, total: 2, best: 9 })
      assert.deepEqual(await complete(false), {
        route: 'KM08',
        rank: 1,
        tied: 2,
        total: 3,
        best: 9,
      })
      assert.deepEqual(await complete(true, 1), {
        route: 'KM08',
        rank: 1,
        tied: 1,
        total: 1,
        best: 6,
      })
    },
  )

  test(name + ': route calls are bound to the current sign and survive phone rejoin', async () => {
    const h = harness(store())
    const { driver, guide, code } = await room(h)
    h.take(driver)
    const trip = new Trip()
    const d = new Drive(trip.road, trip)
    const first = snapshot(d, 'drive')
    const text = routeCall(first.trip)
    await h.send(driver, { type: 'state', seq: 1, data: first })
    await h.send(guide, { type: 'warning', text })
    assert.deepEqual(h.take(driver)[0], { type: 'warning', text })
    h.tick(600)
    d.advance(6.5, neutral())
    const second = snapshot(d, 'drive')
    await h.send(driver, { type: 'state', seq: 2, data: second })
    await h.send(guide, { type: 'warning', text })
    assert.deepEqual(h.take(driver), [])
    await h.relay.disconnect(guide)
    const replacement = h.id('replacement')
    await h.relay.connect(replacement)
    await h.send(replacement, { type: 'join', code })
    assert.deepEqual(
      h.take(replacement).find((e) => e.type === 'state'),
      { type: 'state', seq: 2, data: second },
    )
  })

  test(name + ': join, radio check and seat limits', async () => {
    const h = harness(store())
    const { driver, guide, code } = await room(h)
    assert.deepEqual(h.take(guide).slice(0, 1), [{ type: 'room', role: 'guide', code }])
    assert.deepEqual(h.take(driver), [{ type: 'peer', connected: true }])
    await h.send(guide, { type: 'check' })
    await h.send(guide, { type: 'check' })
    assert.deepEqual(h.take(driver), [{ type: 'check' }])
    const third = h.id('third')
    await h.relay.connect(third)
    await h.send(third, { type: 'join', code })
    assert.deepEqual(h.take(third), [
      { type: 'error', message: 'This room already has a navigator.' },
    ])
    assert.ok(h.closed.has(third))
    const stranger = h.id('stranger')
    await h.relay.connect(stranger)
    await h.send(stranger, { type: 'join', code: '000000' })
    assert.match(JSON.stringify(h.take(stranger)), /Room not found/)
  })

  test(name + ': driver state flows in order and warnings close at sight', async () => {
    const h = harness(store())
    const { driver, guide } = await room(h)
    h.take(guide)
    h.take(driver)
    const d = new Drive()
    await h.send(driver, { type: 'state', seq: 1, data: snapshot(d, 'ready') })
    h.tick(200)
    await h.send(driver, { type: 'state', seq: 2, data: snapshot(d, 'drive') })
    // A frame that arrives late (as Lambda invocations can) never overwrites newer state.
    await h.send(driver, { type: 'state', seq: 1, data: snapshot(d, 'ready') })
    assert.deepEqual(
      h.take(guide).map((e) => e.type === 'state' && [e.seq, e.data.phase]),
      [
        [1, 'ready'],
        [2, 'drive'],
      ],
    )
    await h.send(guide, { type: 'warning', text: 'Slow down' })
    assert.deepEqual(h.take(driver).at(0), { type: 'warning', text: 'Slow down' })
    // Spamming the radio is rate limited before Cedar is even asked.
    await h.send(guide, { type: 'warning', text: 'Fog ahead' })
    assert.deepEqual(h.take(driver), [])
    while (!d.sight) d.advance(0.05, neutral())
    h.tick(600)
    await h.send(driver, { type: 'state', seq: 3, data: snapshot(d, 'drive') })
    await h.send(guide, { type: 'warning', text: 'Slow down' })
    const log = h.take(driver).filter((e) => e.type === 'activity')
    const last = log.at(-1)
    assert.ok(last?.type === 'activity')
    assert.deepEqual(
      last.data.decisions.map((x) => [x.action, x.allowed, x.policy]),
      [
        ['warning', true, 'early-warning'],
        ['warning', false, ''],
      ],
    )
    assert.equal(last.data.engine.startsWith('Cedar '), true)
  })

  test(name + ': results, comparisons and a forged result', async () => {
    const h = harness(store())
    const { driver, guide, code } = await room(h)
    const d = finished()
    await h.send(driver, { type: 'state', seq: 1, data: snapshot(d, 'drive') })
    h.tick(300)
    await h.send(driver, { type: 'state', seq: 2, data: snapshot(d, 'result') })
    h.take(driver)
    const shared = h.take(guide).filter((e) => e.type === 'state')
    const result = shared.at(-1)
    assert.ok(result?.type === 'state' && result.data.result)
    // The navigator replays the driver's own result. Cedar refuses and logs it.
    await h.send(guide, { type: 'state', seq: 99, data: result.data })
    let activity = h.take(driver).filter((e) => e.type === 'activity')
    assert.ok(activity.length === 1 && activity[0].type === 'activity')
    assert.deepEqual(
      activity[0].data.decisions.map((x) => [x.action, x.seat, x.allowed]),
      [
        ['state', 'driver', true],
        ['state', 'guide', false],
      ],
    )
    assert.deepEqual(
      h.take(guide).filter((e) => e.type === 'state'),
      [],
    )
    h.tick(1600)
    await h.send(driver, { type: 'compare', data: { mode: 'speed', speed: 50, hypothesis: false } })
    h.tick(1600)
    await h.send(guide, { type: 'compare', data: { mode: 'speed', speed: 50, hypothesis: false } })
    const toDriver = h.take(driver)
    assert.deepEqual(
      toDriver.filter((e) => e.type === 'compare'),
      [{ type: 'compare', data: { mode: 'speed', speed: 50, hypothesis: false } }],
    )
    activity = toDriver.filter((e) => e.type === 'activity')
    const latest = activity.at(-1)
    assert.ok(latest?.type === 'activity')
    assert.deepEqual(
      latest.data.decisions.slice(-2).map((x) => [x.action, x.seat, x.allowed, x.policy]),
      [
        ['compare', 'driver', false, ''],
        ['compare', 'guide', true, 'post-drive-comparison'],
      ],
    )
    // A new countdown clears the round's decisions.
    h.tick(100)
    await h.send(driver, { type: 'state', seq: 3, data: snapshot(new Drive(), 'ready') })
    const replacement = h.id('replacement')
    await h.send(guide, { type: 'ping' })
    await h.relay.disconnect(guide)
    assert.deepEqual(h.take(driver), [{ type: 'peer', connected: false }])
    await h.relay.connect(replacement)
    await h.send(replacement, { type: 'join', code })
    const initial = h.take(replacement)
    assert.equal(initial.find((e) => e.type === 'state')?.seq, 3)
    const joined = initial.find((e) => e.type === 'activity')
    assert.ok(joined?.type === 'activity')
    assert.deepEqual(joined.data.decisions, [])
  })

  test(
    name + ': choices stay hidden until both seats predict and cannot change on rejoin',
    async () => {
      const h = harness(store())
      const { driver, guide, code } = await room(h)
      const first = finished()
      const guess = { type: 'predict', seq: 1, guess: 'hit' }
      await h.send(driver, { type: 'state', seq: 1, data: snapshot(first, 'drive') })
      await h.send(guide, guess)
      h.tick(500)
      await h.send(driver, { type: 'state', seq: 2, data: snapshot(first, 'result') })
      const picks = (id: string) =>
        h
          .take(id)
          .filter((m) => m.type === 'prediction')
          .map((m) => m.data)
      await h.send(guide, guess) // outstanding request from a previous screen
      await h.send(guide, { ...guess, seq: 2, guess: 'maybe' })
      assert.deepEqual(picks(driver), [])
      await h.send(guide, { ...guess, seq: 2, seat: 'driver' })
      assert.deepEqual(picks(driver), [{ mine: null, other: 'locked' }])
      assert.deepEqual(picks(guide), [{ mine: 'hit', other: null }])
      await h.relay.disconnect(guide)
      const next = h.id('second')
      await h.relay.connect(next)
      await h.send(next, { type: 'join', code })
      assert.deepEqual(picks(next), [{ mine: 'hit', other: null }])
      await h.send(next, { ...guess, seq: 2, guess: 'stop' })
      assert.deepEqual(picks(next), [{ mine: 'hit', other: null }])
      await h.send(driver, { ...guess, seq: 2, guess: 'stop' })
      assert.deepEqual(picks(driver), [{ mine: 'stop', other: 'hit' }])
      assert.deepEqual(picks(next), [{ mine: 'hit', other: 'stop' }])
      h.tick(600)
      await h.send(driver, { type: 'state', seq: 3, data: snapshot(first.retry(), 'ready') })
      await h.send(next, { ...guess, seq: 2 })
      await h.send(driver, { type: 'state', seq: 4, data: snapshot(first, 'result') })
      await h.send(driver, { ...guess, seq: 4 })
      assert.deepEqual(picks(next), [{ mine: null, other: 'locked' }])
    },
  )

  test(name + ': simultaneous predictions are atomic and cannot cross results', async () => {
    const db = store()
    const h = harness(db)
    const { driver, guide, code } = await room(h)
    await h.send(driver, { type: 'state', seq: 1, data: snapshot(finished(), 'result') })
    assert.equal(await db.predict(code, 1, 'driver', guide, 'stop'), false)
    const locks = await Promise.all([
      db.predict(code, 1, 'driver', driver, 'stop'),
      db.predict(code, 1, 'driver', driver, 'hit'),
      db.predict(code, 1, 'guide', guide, 'hit'),
    ])
    assert.equal(locks.filter(Boolean).length, 2)
    assert.equal(locks[2], true)
    assert.equal((await db.room(code))?.guidePick, 'hit')
    await h.send(driver, { type: 'state', seq: 2, data: snapshot(new Drive(), 'ready') })
    assert.equal(await db.predict(code, 1, 'guide', guide, 'hit'), false)
    assert.equal(await db.predict(code, 2, 'guide', guide, 'hit'), false)
    assert.equal((await db.room(code))?.driverPick, undefined)
  })

  test(name + ': the driver leaving closes the room for the navigator', async () => {
    const h = harness(store())
    const { driver, guide, code } = await room(h)
    h.take(guide)
    await h.relay.disconnect(driver)
    assert.deepEqual(h.take(guide), [{ type: 'error', message: 'The driver closed the room.' }])
    assert.ok(h.closed.has(guide))
    await h.relay.disconnect(guide)
    const late = h.id('late')
    await h.relay.connect(late)
    await h.send(late, { type: 'join', code })
    assert.match(JSON.stringify(h.take(late)), /Room not found/)
  })

  test(name + ': malformed frames are refused', async () => {
    const h = harness(store())
    const id = h.id('noise')
    await h.relay.connect(id)
    await h.relay.message(id, 'not json')
    assert.deepEqual(h.take(id), [{ type: 'error', message: 'Invalid message.' }])
    await h.relay.message(id, JSON.stringify({ type: 'state', pad: 'x'.repeat(1100) }))
    assert.deepEqual(h.take(id), [{ type: 'error', message: 'Invalid message.' }])
    await h.send(id, { type: 'warning', text: 'Slow down' })
    assert.deepEqual(h.take(id), [{ type: 'error', message: 'Host or join a room first.' }])
  })
}
