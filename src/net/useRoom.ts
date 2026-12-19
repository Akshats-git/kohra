import { useRef, useState, useEffect } from 'react'
import type { Activity, SharedReplay, FromServer, Snapshot, Warning } from './protocol'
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
  function clearRound() {
    setShared(null)
    setActivity(null)
  }
  function leave() {
    window.clearTimeout(timer.current)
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
    const local = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/room'
    const ws = (socket.current = new WebSocket(import.meta.env.VITE_ROOM_URL || local))
    const timeout = setTimeout(() => ws.close(), 8000)
    ws.onopen = () =>
      ws.send(JSON.stringify(join ? { type: 'join', code: join } : { type: 'host' }))
    ws.onmessage = (e) => {
      if (socket.current !== ws) return
      const msg = JSON.parse(e.data) as FromServer
      switch (msg.type) {
        case 'room':
          clearTimeout(timeout)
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
            ? { type: 'state', data }
            : { type: 'compare', data },
      ),
    )
    return true
  }
  useEffect(
    () => () => {
      clearTimeout(timer.current)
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
