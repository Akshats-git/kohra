import { delhiDay, standing } from '../../src/game/daily.ts'
import { receipt, type LegReceipt } from './standings.ts'
import { randomInt, randomUUID } from 'node:crypto'
import {
  validReplay,
  validState,
  validWarning,
  type FromServer,
  type Guess,
  type Phase,
  type RoomDecision,
  type Snapshot,
} from '../../src/net/protocol.ts'
import type { Action, AuthContext, Members } from '../policies.ts'

/**
 * The room relay, independent of transport and storage. The local `ws` server
 * keeps rooms in memory and asks the Cedar WebAssembly engine. On AWS, API
 * Gateway delivers each WebSocket frame to Lambda, rooms live in DynamoDB and
 * Amazon Verified Permissions evaluates the same Cedar policies.
 */
export type Seat = 'driver' | 'guide'
export type Connection = { id: string; player: string; code?: string; seat?: Seat }
export type RoomRecord = {
  code: string
  driver: string
  driverPlayer: string
  guide?: string
  guidePlayer?: string
  last?: Snapshot
  driverPick?: Guess
  guidePick?: Guess
  seq?: number
  decisions?: RoomDecision[]
}

export interface RoomStore {
  connection(id: string): Promise<Connection | undefined>
  saveConnection(connection: Connection): Promise<void>
  dropConnection(id: string): Promise<void>
  /** Claim a rate-limited action. Fails when the previous claim is newer than `cutoff`. */
  claim(
    id: string,
    slot: 'call' | 'check' | 'predict',
    now: number,
    cutoff: number,
  ): Promise<boolean>
  room(code: string): Promise<RoomRecord | undefined>
  /** Returns false when the code is taken, or 'full' when the relay is at capacity. */
  createRoom(room: RoomRecord): Promise<boolean | 'full'>
  seatGuide(code: string, connection: string, player: string): Promise<boolean>
  vacateGuide(code: string, connection: string): Promise<boolean>
  /**
   * Store the driver's latest state when it is newer than the stored sequence.
   * Repeats of the same phase within `gap` ms are dropped. Resolves to the
   * previous state (or null for the first) when accepted, and false otherwise.
   */
  saveState(
    code: string,
    state: Snapshot,
    seq: number,
    now: number,
    gap: number,
  ): Promise<Snapshot | null | false>
  /** Commit the next leg exactly once. Return a histogram only at the finish. */
  finishLeg(code: string, seq: number, leg: LegReceipt): Promise<number[] | null>
  /** Lock one pick per seat for exactly this result. */
  predict(code: string, seq: number, seat: Seat, id: string, guess: Guess): Promise<boolean>
  /** Append a decision and return the room's most recent decisions. */
  record(code: string, decision: RoomDecision): Promise<RoomDecision[]>
  deleteRoom(code: string): Promise<void>
}
export interface Gateway {
  send(connection: string, event: FromServer): Promise<void>
  close(connection: string): Promise<void>
}
export interface Authorizer {
  engine: { name: string; where: string }
  authorize(
    code: string,
    members: Members,
    sender: string,
    action: Action,
    context: AuthContext,
  ): Promise<string | null>
}

export const keepDecisions = 8
const members = (room: RoomRecord): Members => ({
  driver: room.driverPlayer,
  guide: room.guidePlayer,
})
const phaseOf = (room: RoomRecord): AuthContext =>
  room.last ? { phase: room.last.phase, seen: room.last.seen } : { phase: 'menu', seen: false }

export class Relay {
  constructor(
    private store: RoomStore,
    private gateway: Gateway,
    private cedar: Authorizer,
    private options: { address?: () => string | undefined; now?: () => number } = {},
  ) {}
  private now() {
    return this.options.now?.() ?? Date.now()
  }
  async connect(id: string) {
    await this.store.saveConnection({ id, player: randomUUID() })
  }
  async reject(id: string, message: string) {
    await this.gateway.send(id, { type: 'error', message })
    await this.gateway.close(id)
  }
  private async activity(room: RoomRecord, to: (string | undefined)[], decisions?: RoomDecision[]) {
    const data = {
      engine: this.cedar.engine.name,
      where: this.cedar.engine.where,
      decisions: (decisions ?? room.decisions ?? []).slice(-keepDecisions),
    }
    await Promise.all(
      to.filter(Boolean).map((c) => this.gateway.send(c!, { type: 'activity', data })),
    )
  }
  private async decide(
    room: RoomRecord,
    connection: Connection,
    action: Action,
    context: AuthContext,
  ) {
    const started = performance.now()
    const policy = await this.cedar.authorize(
      room.code,
      members(room),
      connection.player,
      action,
      context,
    )
    return { policy, ms: Math.max(0, Math.round((performance.now() - started) * 10) / 10) }
  }
  private async record(room: RoomRecord, decision: RoomDecision) {
    const decisions = await this.store.record(room.code, decision)
    await this.activity(room, [room.driver, room.guide], decisions)
  }

  private async predictions(room: RoomRecord, seat: Seat) {
    const id = room[seat]
    if (!id || room.seq === undefined || room.last?.phase !== 'result') return
    const mine = room[seat === 'driver' ? 'driverPick' : 'guidePick'] ?? null
    const theirs = seat === 'driver' ? room.guidePick : room.driverPick
    if (!mine && !theirs) return
    await this.gateway.send(id, {
      type: 'prediction',
      seq: room.seq,
      data: { mine, other: theirs ? (mine ? theirs : 'locked') : null },
    })
  }

  async message(id: string, raw: string) {
    let msg
    try {
      if (raw.length > 1024) throw new Error('Too large')
      msg = JSON.parse(raw)
    } catch {
      return this.reject(id, 'Invalid message.')
    }
    if (!msg || typeof msg !== 'object') return this.reject(id, 'Invalid message.')
    const connection = await this.store.connection(id)
    if (!connection) return this.reject(id, 'Connection expired. Reopen the room.')
    if (!connection.code) return this.enter(connection, msg)
    const room = await this.store.room(connection.code)
    if (!room) return
    const seat: Seat = room.driver === id ? 'driver' : 'guide'
    const current = phaseOf(room)
    const now = this.now()

    if (msg.type === 'state' && validState(msg.data)) {
      const { policy, ms } = await this.decide(room, connection, 'state', current)
      if (!policy) {
        // Only the driver may publish. A navigator that forges a run gets a
        // recorded refusal (at most one every 1.5 s) and changes nothing.
        if (await this.store.claim(id, 'call', now, now - 1500))
          await this.record(room, {
            action: 'state',
            seat,
            phase: current.phase,
            policy: '',
            allowed: false,
            ms,
          })
        return
      }
      const seq = Number.isSafeInteger(msg.seq) && msg.seq >= 0 ? msg.seq : now
      const previous = await this.store.saveState(room.code, msg.data, seq, now, 40)
      if (previous === false) return
      if (room.guide) await this.gateway.send(room.guide, { type: 'state', seq, data: msg.data })
      if (msg.data.phase === 'result' && msg.data.trip && room.guide) {
        const leg = receipt(previous, msg.data, delhiDay(now))
        if (leg) {
          try {
            const counts = await this.store.finishLeg(room.code, seq, leg)
            if (counts && leg.final) {
              const data = standing(leg.final.route, leg.final.points, counts)
              await Promise.all(
                [room.driver, room.guide].map((id) =>
                  this.gateway.send(id, { type: 'standing', seq, data }),
                ),
              )
            }
          } catch {
            console.error('Route standings unavailable')
          }
        }
      }
      if (msg.data.phase === 'result' && previous?.phase !== 'result')
        await this.record(room, {
          action: 'state',
          seat,
          phase: previous?.phase ?? 'menu',
          policy,
          allowed: true,
          ms,
        })
    } else if (msg.type === 'check') {
      if (!(await this.decide(room, connection, 'check', current)).policy) return
      // One practice call per navigator. It never enters the drive history.
      if (!(await this.store.claim(id, 'check', now, -Infinity))) return
      await Promise.all([
        this.gateway.send(room.driver, { type: 'check' }),
        this.gateway.send(id, { type: 'check' }),
      ])
    } else if (msg.type === 'warning' && validWarning(msg.text, room.last?.trip)) {
      if (!(await this.store.claim(id, 'call', now, now - 480))) return
      const { policy, ms } = await this.decide(room, connection, 'warning', current)
      if (policy) await this.gateway.send(room.driver, { type: 'warning', text: msg.text })
      await this.record(room, {
        action: 'warning',
        seat,
        phase: current.phase,
        policy: policy ?? '',
        allowed: !!policy,
        ms,
      })
    } else if (msg.type === 'predict' && (msg.guess === 'hit' || msg.guess === 'stop')) {
      if (room.seq === undefined || msg.seq !== room.seq || current.phase !== 'result') return
      if (!(await this.store.claim(id, 'predict', now, now - 400))) return
      const { policy, ms } = await this.decide(room, connection, 'predict', current)
      if (!policy) return
      const saved = await this.store.predict(room.code, room.seq, seat, id, msg.guess)
      const latest = await this.store.room(room.code)
      if (!latest || latest.seq !== room.seq || latest[seat] !== id) return
      // Retried requests can recover a lost confirmation without changing the choice.
      await this.predictions(latest, seat)
      if (saved) {
        await this.predictions(latest, seat === 'driver' ? 'guide' : 'driver')
        await this.record(latest, {
          action: 'predict',
          seat,
          phase: 'result',
          policy,
          allowed: true,
          ms,
        })
      }
    } else if (msg.type === 'compare' && msg.data && typeof msg.data === 'object') {
      if (!(await this.store.claim(id, 'call', now, now - 1500))) return
      const { policy, ms } = await this.decide(room, connection, 'compare', current)
      if (policy && !validReplay(msg.data, room.last?.result, room.last?.previous)) return
      if (policy) {
        // Only relay a selection. Both recordings come from the driver.
        const { mode, speed, hypothesis } = msg.data
        const event: FromServer = {
          type: 'compare',
          data: mode === 'previous' ? { mode } : { mode, speed, hypothesis },
        }
        await Promise.all([
          this.gateway.send(room.driver, event),
          room.guide && this.gateway.send(room.guide, event),
        ])
      }
      await this.record(room, {
        action: 'compare',
        seat,
        phase: current.phase,
        policy: policy ?? '',
        allowed: !!policy,
        ms,
      })
    }
  }

  private async enter(connection: Connection, msg: { type?: unknown; code?: unknown }) {
    const { id, player } = connection
    if (msg.type === 'host') {
      let code = ''
      for (let attempt = 0; ; attempt++) {
        if (attempt > 8) return this.reject(id, 'Room limit reached.')
        code = String(randomInt(100000, 1000000))
        const created = await this.store.createRoom({
          code,
          driver: id,
          driverPlayer: player,
          decisions: [],
        })
        if (created === 'full') return this.reject(id, 'Room limit reached.')
        if (created) break
      }
      await this.store.saveConnection({ ...connection, code, seat: 'driver' })
      await this.gateway.send(id, {
        type: 'room',
        role: 'driver',
        code,
        address: this.options.address?.(),
      })
    } else if (msg.type === 'join') {
      const code = String(msg.code)
      const room = /^[0-9]{6}$/.test(code) ? await this.store.room(code) : undefined
      if (!room) return this.reject(id, 'Room not found. Check the code.')
      if (room.guide || !(await this.store.seatGuide(code, id, player)))
        return this.reject(id, 'This room already has a navigator.')
      await this.store.saveConnection({ ...connection, code, seat: 'guide' })
      await this.gateway.send(id, { type: 'room', role: 'guide', code })
      await this.gateway.send(room.driver, { type: 'peer', connected: true })
      // Fetch the most recent state after seating, including any pick made
      // while the guide was joining. The client ignores older sequence numbers.
      const current = await this.store.room(code)
      if (current?.guide !== id) return
      if (current.last)
        await this.gateway.send(id, { type: 'state', seq: current.seq ?? 0, data: current.last })
      await this.predictions(current, 'guide')
      await this.activity(current, [id])
    } else return this.reject(id, 'Host or join a room first.')
  }

  async disconnect(id: string) {
    const connection = await this.store.connection(id)
    await this.store.dropConnection(id)
    if (!connection?.code) return
    const room = await this.store.room(connection.code)
    if (!room) return
    if (room.driver === id) {
      await this.store.deleteRoom(room.code)
      if (room.guide) await this.reject(room.guide, 'The driver closed the room.')
    } else if (room.guide === id && (await this.store.vacateGuide(room.code, id))) {
      await this.gateway.send(room.driver, { type: 'peer', connected: false })
    }
  }
}

/** Rooms held in process memory for local and LAN play. */
export class MemoryStore implements RoomStore {
  rooms = new Map<
    string,
    RoomRecord & { stateAt?: number; progress?: string; finishedSeq?: number }
  >()
  private routes = new Map<string, number[]>()
  private routeDay = -1
  async finishLeg(code: string, seq: number, leg: LegReceipt) {
    const room = this.rooms.get(code)
    if (
      !room?.guide ||
      room.seq !== seq ||
      room.finishedSeq === seq ||
      (leg.before && room.progress !== leg.before)
    )
      return null
    room.progress = leg.after
    room.finishedSeq = seq
    if (!leg.final) return null
    const { day, route, points } = leg.final
    if (day !== this.routeDay) {
      this.routeDay = day
      this.routes.clear()
    }
    const counts = this.routes.get(route) ?? Array(13).fill(0)
    counts[points]++
    this.routes.set(route, counts)
    return [...counts]
  }
  connections = new Map<string, Connection & { call?: number; check?: number; predict?: number }>()
  constructor(private limit = 128) {}
  async connection(id: string) {
    const c = this.connections.get(id)
    return c && { id: c.id, player: c.player, code: c.code, seat: c.seat }
  }
  async saveConnection(connection: Connection) {
    this.connections.set(connection.id, { ...this.connections.get(connection.id), ...connection })
  }
  async dropConnection(id: string) {
    this.connections.delete(id)
  }
  async claim(id: string, slot: 'call' | 'check' | 'predict', now: number, cutoff: number) {
    const c = this.connections.get(id)
    if (!c || (c[slot] !== undefined && c[slot]! > cutoff)) return false
    c[slot] = now
    return true
  }
  async room(code: string) {
    const r = this.rooms.get(code)
    return r && structuredClone(r)
  }
  async createRoom(room: RoomRecord) {
    if (this.rooms.size >= this.limit) return 'full' as const
    if (this.rooms.has(room.code)) return false
    this.rooms.set(room.code, structuredClone(room))
    return true
  }
  async seatGuide(code: string, connection: string, player: string) {
    const r = this.rooms.get(code)
    if (!r || r.guide) return false
    r.guide = connection
    r.guidePlayer = player
    return true
  }
  async vacateGuide(code: string, connection: string) {
    const r = this.rooms.get(code)
    if (!r || r.guide !== connection) return false
    delete r.guide
    delete r.guidePlayer
    return true
  }
  async saveState(code: string, state: Snapshot, seq: number, now: number, gap: number) {
    const r = this.rooms.get(code)
    if (!r || (r.seq !== undefined && seq <= r.seq)) return false
    if (r.last && r.last.phase === state.phase && now - r.stateAt! < gap) return false
    const previous = r.last ?? null
    r.last = structuredClone(state)
    delete r.driverPick
    delete r.guidePick
    r.seq = seq
    r.stateAt = now
    if (state.phase === 'ready') r.decisions = []
    return previous
  }
  async predict(code: string, seq: number, seat: Seat, id: string, guess: Guess) {
    const r = this.rooms.get(code)
    const key = seat === 'driver' ? 'driverPick' : 'guidePick'
    if (!r || r.seq !== seq || r.last?.phase !== 'result' || r[seat] !== id || r[key]) return false
    r[key] = guess
    return true
  }
  async record(code: string, decision: RoomDecision) {
    const r = this.rooms.get(code)
    if (!r) return []
    r.decisions = [...(r.decisions ?? []), decision].slice(-keepDecisions)
    return structuredClone(r.decisions)
  }
  async deleteRoom(code: string) {
    this.rooms.delete(code)
  }
}

export type { Phase }
