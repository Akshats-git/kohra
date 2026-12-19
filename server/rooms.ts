import { randomUUID } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import type { IncomingMessage } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { localCedar } from './permissions.ts'
import { MemoryStore, Relay, type Gateway } from './relay/core.ts'
import type { FromServer } from '../src/net/protocol.ts'

function lanAddress() {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a?.family === 'IPv4' && !a.internal)
  return addresses.find((a) => a?.address.startsWith('192.168.'))?.address ?? addresses[0]?.address
}

/** Local and LAN play: the shared relay over `ws`, with rooms in memory and Cedar in WebAssembly. */
export function attachRooms(server: import('node:net').Server) {
  const sockets = new Map<string, WebSocket>()
  const gateway: Gateway = {
    async send(id: string, event: FromServer) {
      const ws = sockets.get(id)
      if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 16384)
        ws.send(JSON.stringify(event))
    },
    async close(id: string) {
      sockets.get(id)?.close(1008)
    },
  }
  const relay = new Relay(new MemoryStore(), gateway, localCedar, {
    address() {
      const addr = server.address()
      const publicBind =
        typeof addr === 'object' && addr && ['::', '0.0.0.0'].includes(addr.address)
      return publicBind ? lanAddress() : undefined
    },
  })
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
    const id = randomUUID()
    sockets.set(id, ws)
    // Frames from one socket are handled strictly in arrival order, like a TCP stream.
    let queue = relay.connect(id)
    const run = (task: () => Promise<void>) => {
      queue = queue.then(task).catch((e) => console.error('Room relay error', e))
    }
    const hello = setTimeout(() => run(() => relay.reject(id, 'Connection timed out.')), 8000)
    ws.on('pong', () => awaiting.delete(ws))
    ws.on('error', () => ws.terminate())
    ws.on('message', (raw) => {
      clearTimeout(hello)
      run(() => relay.message(id, raw.toString()))
    })
    ws.on('close', () => {
      clearTimeout(hello)
      awaiting.delete(ws)
      run(async () => {
        await relay.disconnect(id)
        sockets.delete(id)
      })
    })
  })
  server.on('close', () => {
    clearInterval(timer)
    wss.close()
  })
  return wss
}
