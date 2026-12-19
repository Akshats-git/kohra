import { randomInt, randomUUID } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import type { IncomingMessage } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { authorize, cedarVersion } from './permissions.ts'
import {
  validReplay,
  validState,
  warnings,
  type RoomDecision,
  type FromServer,
  type Snapshot,
} from '../src/net/protocol.ts'

type Room = {
  driver: WebSocket
  guide?: WebSocket
  members: { driver: string; guide?: string }
  last?: Snapshot
  decisions: RoomDecision[]
}
const send = (ws: WebSocket | undefined, event: FromServer) => {
  if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 16384) ws.send(JSON.stringify(event))
}
function activity(room: Room, ws: WebSocket | undefined) {
  send(ws, { type: 'activity', data: { version: cedarVersion, decisions: room.decisions } })
}
function record(room: Room, decision: RoomDecision) {
  room.decisions.push(decision)
  if (room.decisions.length > 5) room.decisions.shift()
  activity(room, room.guide)
  activity(room, room.driver)
}
function lanAddress() {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a?.family === 'IPv4' && !a.internal)
  return addresses.find((a) => a?.address.startsWith('192.168.'))?.address ?? addresses[0]?.address
}
export function attachRooms(server: import('node:net').Server) {
  const rooms = new Map<string, Room>()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  server.on('upgrade', (req: IncomingMessage, socket: import('node:net').Socket, head: Buffer) => {
    if (req.url !== '/room') return
    if (
      !req.headers.host ||
      !['http://', 'https://'].some((s) => req.headers.origin === s + req.headers.host)
    ) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
  })
  const awaiting = new Set<WebSocket>()
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (awaiting.has(ws)) ws.terminate()
      else {
        awaiting.add(ws)
        ws.ping()
      }
    }
  }, 15000)
  timer.unref()
  wss.on('connection', (ws) => {
    const player = randomUUID()
    let code = '',
      joined: Room | undefined,
      radioChecked = false,
      lastCall = 0,
      lastState = 0
    const reject = (message: string) => {
      send(ws, { type: 'error', message })
      ws.close(1008)
    }
    const hello = setTimeout(() => reject('Connection timed out.'), 8000)
    ws.on('pong', () => awaiting.delete(ws))
    ws.on('error', () => ws.terminate())
    ws.on('message', (raw) => {
      let msg
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return reject('Invalid message.')
      }
      if (!msg || typeof msg !== 'object') return reject('Invalid message.')
      if (!joined) {
        clearTimeout(hello)
        if (msg.type === 'host') {
          if (rooms.size >= 128) return reject('Room limit reached.')
          do {
            code = String(randomInt(100000, 1000000))
          } while (rooms.has(code))
          joined = { driver: ws, members: { driver: player }, decisions: [] }
          rooms.set(code, joined)
          const addr = server.address()
          const publicBind =
            typeof addr === 'object' && addr && ['::', '0.0.0.0'].includes(addr.address)
          send(ws, {
            type: 'room',
            role: 'driver',
            code,
            address: publicBind ? lanAddress() : undefined,
          })
        } else if (msg.type === 'join') {
          code = String(msg.code)
          const room = rooms.get(code)
          if (!room) return reject('Room not found. Check the code.')
          if (room.guide) return reject('This room already has a navigator.')
          joined = room
          room.guide = ws
          room.members.guide = player
          send(ws, { type: 'room', role: 'guide', code })
          send(room.driver, { type: 'peer', connected: true })
          if (room.last) send(ws, { type: 'state', data: room.last })
          activity(room, ws)
        } else reject('Host or join a room first.')
        return
      }
      const now = Date.now()
      const current = joined.last ?? { phase: 'menu', seen: false }
      if (msg.type === 'state' && validState(msg.data)) {
        if (now - lastState < 40 && current.phase === msg.data.phase) return
        lastState = now
        const policy = authorize(code, joined.members, player, 'state', current)
        if (!policy) return
        joined.last = msg.data
        send(joined.guide, { type: 'state', data: msg.data })
        if (msg.data.phase === 'ready') joined.decisions = []
        if (msg.data.phase === 'result' && current.phase !== 'result')
          record(joined, { action: 'state', phase: current.phase, policy })
      } else if (msg.type === 'check' && !radioChecked) {
        if (!authorize(code, joined.members, player, 'check', current)) return
        radioChecked = true
        send(joined.driver, { type: 'check' })
        send(ws, { type: 'check' })
      } else if (msg.type === 'warning' && warnings.includes(msg.text) && now - lastCall > 480) {
        const policy = authorize(code, joined.members, player, 'warning', current)
        if (!policy) return
        lastCall = now
        send(joined.driver, { type: 'warning', text: msg.text })
        record(joined, { action: 'warning', phase: current.phase, policy })
      } else if (msg.type === 'compare' && now - lastCall > 1500) {
        const policy = authorize(code, joined.members, player, 'compare', current)
        if (!policy || !validReplay(msg.data, joined.last?.result, joined.last?.previous)) return
        lastCall = now
        // Only relay a selection. Both recordings come from the driver.
        const { mode, speed, hypothesis } = msg.data
        const event: FromServer = {
          type: 'compare',
          data: mode === 'previous' ? { mode } : { mode, speed, hypothesis },
        }
        send(joined.driver, event)
        send(joined.guide, event)
        record(joined, { action: 'compare', phase: current.phase, policy })
      }
    })
    ws.on('close', () => {
      clearTimeout(hello)
      awaiting.delete(ws)
      if (!joined) return
      if (joined.driver === ws) {
        rooms.delete(code)
        if (joined.guide) {
          send(joined.guide, { type: 'error', message: 'The driver closed the room.' })
          joined.guide.close()
        }
      } else if (joined.guide === ws) {
        joined.guide = undefined
        joined.members.guide = undefined
        send(joined.driver, { type: 'peer', connected: false })
      }
    })
  })
  server.on('close', () => {
    clearInterval(timer)
    wss.close()
  })
  return wss
}
