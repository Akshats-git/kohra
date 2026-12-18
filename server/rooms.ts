import { randomInt } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import type { IncomingMessage } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { validState, warnings, type FromServer, type Snapshot } from '../src/net/protocol.ts'

type Room = { driver: WebSocket; guide?: WebSocket; last?: Snapshot }
const send = (ws: WebSocket | undefined, event: FromServer) => {
  if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 16384) ws.send(JSON.stringify(event))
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
    let code = '',
      joined: Room | undefined,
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
          joined = { driver: ws }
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
          send(ws, { type: 'room', role: 'guide', code })
          send(room.driver, { type: 'peer', connected: true })
          if (room.last) send(ws, { type: 'state', data: room.last })
        } else reject('Host or join a room first.')
        return
      }
      const now = Date.now()
      if (ws === joined.driver && msg.type === 'state' && validState(msg.data)) {
        if (now - lastState < 40 && joined.last?.phase === msg.data.phase) return
        lastState = now
        joined.last = msg.data
        send(joined.guide, { type: 'state', data: msg.data })
      } else if (
        ws === joined.guide &&
        msg.type === 'warning' &&
        joined.last?.phase === 'drive' &&
        !joined.last.seen &&
        warnings.includes(msg.text) &&
        now - lastCall > 480
      ) {
        lastCall = now
        send(joined.driver, { type: 'warning', text: msg.text })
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
