import { useRef, useState, useEffect } from 'react'
import type { Activity, SharedReplay, FromServer, Snapshot, Warning } from './protocol'

const localRoom = () =>
  (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/room'
/** Set at build time for the AWS deployment: API Gateway's WebSocket stage. */
export const cloudRoom: string | undefined = import.meta.env.VITE_ROOM_URL || undefined
const roomUrl = cloudRoom ?? localRoom()
export function useRoom(acceptWarning: (text: Warning) => boolean) {
  const socket = useRef<WebSocket | null>(null)
  const [code, setCode] = useState('')
  const [role, setRole] = useState<'driver' | 'guide' | null>(null)
  const [remote, setRemote] = useState<Snapshot | null>(null)
  const [ready, setReady] = useState(false)
  const [checked, setChecked] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [warning, setWarning] = useState<Warning | null>(null)
  const [address, setAddress] = useState('')
  const [activity, setActivity] = useState<Activity | null>(null)
  const [shared, setShared] = useState<SharedReplay | null>(null)
  const timer = useRef(0)
  const seq = useRef(0)
  const keepalive = useRef(0)
  function clearRound() {
    setShared(null)
    setActivity(null)
  }
  function leave() {
    window.clearTimeout(timer.current)
    window.clearInterval(keepalive.current)
    socket.current?.close()
    socket.current = null
    clearRound()
    setCode('')
    setRole(null)
    setReady(false)
    setChecked(false)
    setError('')
    setRemote(null)
    setPending(false)
    setWarning(null)
    setAddress('')
  }
  function open(join?: string) {
    leave()
    setPending(true)
    seq.current = 0
    let latest = -1
    const ws = (socket.current = new WebSocket(roomUrl))
    const timeout = setTimeout(() => ws.close(), 8000)
    ws.onopen = () =>
      ws.send(JSON.stringify(join ? { type: 'join', code: join } : { type: 'host' }))
    ws.onmessage = (e) => {
      if (socket.current !== ws) return
      const msg = JSON.parse(e.data) as FromServer
      switch (msg.type) {
        case 'room':
          clearTimeout(timeout)
          // API Gateway closes WebSockets that stay silent for ten minutes.
          keepalive.current = window.setInterval(
            () => ws.readyState === WebSocket.OPEN && ws.send('{"type":"ping"}'),
            240000,
          )
          setRole(msg.role)
          setCode(msg.code)
          setPending(false)
          setAddress(msg.address || '')
          break
        case 'peer':
          setReady(msg.connected)
          setChecked(false)
          break
        case 'check':
          setChecked(true)
          break
        case 'warning':
          if (!acceptWarning(msg.text)) break
          setWarning(msg.text)
          clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setWarning(null), 2000)
          break
        case 'compare':
          setShared(msg.data)
          break
        case 'activity':
          setActivity(msg.data)
          break
        case 'state':
          // Concurrent relay invocations can finish sending in the opposite
          // order to their writes. A delayed drive must never reopen a result.
          if (msg.seq <= latest) break
          latest = msg.seq
          if (msg.data.phase === 'ready') clearRound()
          setRemote(msg.data)
          break
        case 'error':
          leave()
          setError(msg.message)
          break
      }
    }
    ws.onclose = () => {
      clearTimeout(timeout)
      if (socket.current === ws) {
        leave()
        setError('Connection lost. Reopen the room to reconnect.')
      }
    }
  }
  function send(data: Snapshot | Warning | SharedReplay) {
    const ws = socket.current
    if (ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount >= 16384) return false
    ws.send(
      JSON.stringify(
        typeof data === 'string'
          ? { type: 'warning', text: data }
          : 'phase' in data
            ? { type: 'state', seq: ++seq.current, data }
            : { type: 'compare', data },
      ),
    )
    return true
  }
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      clearInterval(keepalive.current)
      socket.current?.close()
      socket.current = null
    },
    [],
  )
  return {
    checked,
    checkRadio() {
      const ws = socket.current
      if (ws?.readyState === WebSocket.OPEN && !checked) ws.send(JSON.stringify({ type: 'check' }))
    },
    /**
     * Attempt the other seat's privilege so players can watch Cedar refuse it:
     * the navigator republishes the driver's run, the driver starts a comparison.
     */
    probe() {
      const ws = socket.current
      if (ws?.readyState !== WebSocket.OPEN) return false
      if (role === 'guide' && remote)
        ws.send(JSON.stringify({ type: 'state', seq: 0, data: remote }))
      else if (role === 'driver')
        ws.send(
          JSON.stringify({
            type: 'compare',
            data: { mode: 'speed', speed: 70, hypothesis: false },
          }),
        )
      else return false
      return true
    },
    activity,
    shared,
    clearRound,
    code,
    role,
    remote,
    ready,
    pending,
    error,
    warning,
    address,
    open,
    leave,
    send,
  }
}
export type Room = ReturnType<typeof useRoom>
