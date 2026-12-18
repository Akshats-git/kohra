import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight,
  ArrowLeft,
  X,
  Radio,
  OctagonAlert,
  CloudFog,
  CornerDownLeft,
  CornerDownRight,
} from 'lucide-react'
import { centre, heading } from '../game/drive'
import type { Room } from '../net/useRoom'
import { Replay } from './Replay'
import type { Snapshot, Warning } from '../net/protocol'

export function Lobby({
  room,
  exit,
  start,
  join,
}: {
  room: Room
  exit: () => void
  start: () => void
  join: boolean
}) {
  const [pin, setPin] = useState('')
  const url = new URL(location.href)
  if (room.address && ['localhost', '127.0.0.1'].includes(url.hostname)) url.hostname = room.address
  url.search = ''
  url.searchParams.set('room', room.code)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  return (
    <div className="shade">
      <section className="panel lobby" role="dialog" aria-label="Co-op room">
        <div className="between">
          <label>Co-op · {join ? 'Navigator' : 'Driver'}</label>
          <button className="icon" aria-label="Close room" onClick={exit}>
            <X size={18} />
          </button>
        </div>
        <h2>{join ? 'Join a drive' : 'Invite a friend'}</h2>
        {room.error && <p role="alert">{room.error}</p>}
        {join ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              room.open(pin)
            }}
          >
            <p>Enter the six digits on the driver's screen.</p>
            <input
              className="pin"
              aria-label="Room code"
              autoFocus
              inputMode="numeric"
              autoComplete="off"
              placeholder="000000"
              pattern="[0-9]{6}"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            />
            <button className="main full" disabled={pin.length !== 6 || room.pending}>
              {room.pending ? 'Connecting…' : 'Join room'}
              <ArrowRight size={18} />
            </button>
          </form>
        ) : room.code ? (
          <div className="invite">
            <p>Scan on the same Wi-Fi or join using this code.</p>
            {!local && <QRCodeSVG value={url.href} size={154} marginSize={3} />}
            <div className="code">{room.code}</div>
            {local ? (
              <p className="caption">
                This link only works on this device. For phones, start the preview with --host on
                trusted Wi-Fi.
              </p>
            ) : (
              <a href={url.href} target="_blank" rel="noreferrer">
                {url.host}
              </a>
            )}
            <button className="main full" onClick={start} disabled={!room.ready}>
              {room.ready ? 'Start drive' : 'Waiting for navigator…'} <Radio size={18} />
            </button>
          </div>
        ) : room.pending ? (
          <p>Opening room…</p>
        ) : (
          <button className="minor full" onClick={() => room.open()}>
            Try again
          </button>
        )}
      </section>
    </div>
  )
}

function Route({ info: s }: { info: Snapshot }) {
  const road = { truck: 0, visibility: s.limit, direction: s.dir }
  const x = (z: number) => 140 + (centre(road, z) - 7 * s.dir) * 6
  const y = (z: number) => 236 + (s.metres - z) * 1.1
  const line = Array.from({ length: 126 }, (_, i) => x(i * 5) + ',' + y(i * 5)).join(' ')
  return (
    <svg viewBox="0 0 280 300" className="map" aria-label="Upcoming highway and fog bank">
      <defs>
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse" y={y(0) % 20}>
          <path d="M20 0H0V20" fill="none" stroke="#89aece" opacity=".14" />
        </pattern>
        <pattern id="mist" width="26" height="13" patternUnits="userSpaceOnUse">
          <path d="M2 9h16" fill="none" stroke="#a5dcdf" opacity=".38" strokeLinecap="round" />
        </pattern>
      </defs>
      <rect width="280" height="300" fill="url(#grid)" />
      <rect width="280" height="750" y={y(95) - 750} fill="url(#mist)" />
      <polyline points={line} stroke="#304857" strokeWidth="32" fill="none" />
      <polyline points={line} stroke="#faba4f" strokeWidth="3" fill="none" strokeDasharray="7 6" />
      <g
        transform={
          'translate(' +
          x(s.metres) +
          ' 236) rotate(' +
          (Math.atan((heading(road, s.metres) * 6) / 1.1) * 180) / Math.PI +
          ')'
        }
      >
        <circle r="22" fill="#ffbd52" opacity=".21" />
        <path d="M0 -17 11 12 0 7 -11 12Z" fill="#ffbd52" stroke="#1b232d" strokeWidth="2" />
      </g>
    </svg>
  )
}
export function Navigator({ room, exit }: { room: Room; exit: () => void }) {
  const s = room.remote
  const [sent, setSent] = useState<Warning | null>(null)
  function alertDriver(w: Warning) {
    room.send(w)
    setSent(w)
    setTimeout(() => setSent(null), 800)
  }
  if (s?.result) return <Replay key="guest" guest event={s.result} exit={exit} again={() => {}} />
  const right = (s?.dir ?? 1) > 0
  return (
    <div className="navigator">
      <section>
        <div className="between">
          <button className="icon" aria-label="Leave room" onClick={exit}>
            <ArrowLeft size={17} />
          </button>
          <label>Navigator · {room.code}</label>
        </div>
        {!s ? (
          <div className="standby">
            <Radio color="#ffc051" size={52} />
            <h2>You're connected</h2>
            <p>
              Tell your driver when the road bends or visibility drops. Waiting for the driver to
              start.
            </p>
          </div>
        ) : (
          <>
            <div className="reading">
              <div>
                <label>Speed</label>
                <b>{s.speed} km/h</b>
              </div>
              <div>
                <label>Visibility</label>
                <b>{s.visibility} m</b>
              </div>
            </div>
            <Route info={s} />
            <h3>
              {s.phase === 'pause'
                ? 'Driver paused'
                : s.phase === 'ready'
                  ? 'Drive starting…'
                  : s.metres < 95
                    ? 'Fog in ' + (95 - s.metres) + ' m'
                    : s.metres < 215
                      ? 'Visibility dropping'
                      : 'Dense fog'}
            </h3>
            <p>
              {s.metres < 205 ? (right ? 'Right' : 'Left') + ' bend · ' : ''}Visibility ahead{' '}
              {s.limit} m
            </p>
            <div className="pings">
              <button
                className="minor"
                disabled={s.metres > 210}
                onClick={() => alertDriver(right ? 'Bend right' : 'Bend left')}
              >
                {right ? <CornerDownRight /> : <CornerDownLeft />}Bend {right ? 'right' : 'left'}
              </button>
              <button className="minor" onClick={() => alertDriver('Fog ahead')}>
                <CloudFog />
                Fog ahead
              </button>
              <button className="main" onClick={() => alertDriver('Slow down')}>
                <OctagonAlert />
                Slow down
              </button>
            </div>
            <div className="caption" role="status">
              {sent ? 'Sent · ' + sent : 'Tap to warn the driver'}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
