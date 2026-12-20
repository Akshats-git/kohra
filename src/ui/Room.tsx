import { isRoute } from '../game/trip'
import { goal } from '../game/routeChallenge'
import { TripBoard, TripBrief, TripClue } from './Trip'
import { useState, useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Copy,
  X,
  Radio,
  Check,
  Truck,
  OctagonAlert,
  CloudFog,
  CornerDownLeft,
  CornerDownRight,
} from 'lucide-react'
import { previewStop } from '../game/comparison'
import { centre, firstRoad, fog, heading } from '../game/drive'
import { cloudRoom, type Room } from '../net/useRoom'
import { Replay } from './Replay'
import type { Snapshot, Warning } from '../net/protocol'
import './briefing.css'

export function BrakeGuide() {
  return (
    <div className="brakeGuide">
      <div>
        <CloudFog />
        <div>
          <b>Before the fog</b>
          <p>Hold the brake to slow down. Release to cruise.</p>
        </div>
      </div>
      <div>
        <Truck />
        <div>
          <b>When the truck appears</b>
          <p>Tap the brake once for a full stop.</p>
        </div>
      </div>
    </div>
  )
}

function JoinForm({ room, invite }: { room: Room; invite: string | null }) {
  const [pin, setPin] = useState(invite ?? '')
  const [submitted, setSubmitted] = useState(pin)
  const input = useRef<HTMLInputElement>(null)
  const error = submitted === pin && room.error

  useEffect(() => {
    if (!room.error) return
    input.current?.focus()
    input.current?.select()
  }, [room.error])

  // Scanning a QR starts the connection in Game. Keep the keyboard closed until a code is needed.
  if (invite && !room.error) return <p role="status">Connecting to room {submitted}…</p>

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (pin.length !== 6 || room.pending) return
        setSubmitted(pin)
        room.open(pin)
      }}
    >
      <p id="pinHint">Enter the six digits on the driver’s screen.</p>
      <input
        ref={input}
        className="pin"
        aria-label="Room code"
        aria-describedby={error ? 'pinError' : 'pinHint'}
        aria-invalid={!!error}
        autoFocus
        inputMode="numeric"
        autoComplete="off"
        placeholder="––––––"
        pattern="[0-9]{6}"
        required
        readOnly={room.pending}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
      />
      {error && (
        <p id="pinError" role="alert">
          {error}
        </p>
      )}
      <button className="main full" disabled={pin.length !== 6 || room.pending}>
        {room.pending ? 'Connecting…' : 'Join room'} <ArrowRight size={18} />
      </button>
    </form>
  )
}

function Invitation({ room }: { room: Room }) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2400)
    return () => window.clearTimeout(timer)
  }, [copied])

  const url = new URL(location.pathname, location.origin)
  if (room.address && ['localhost', '127.0.0.1'].includes(url.hostname)) url.hostname = room.address
  url.searchParams.set('room', room.code)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  async function copy() {
    try {
      await navigator.clipboard.writeText(local ? room.code : url.href)
      setCopied(true)
    } catch {
      setCopyError(true)
    }
  }

  return (
    <div className="invite">
      {!local && (
        <QRCodeSVG value={url.href} title="Scan to join as navigator" size={164} marginSize={4} />
      )}
      <div className="inviteDetails">
        <p>
          {local
            ? 'Enter this code in “Join room” in a second tab.'
            : cloudRoom
              ? 'Scan with a phone or use this code in “Join room”.'
              : 'Scan on the same Wi-Fi or use this code in “Join room”.'}
        </p>
        <div className="code">{room.code}</div>
        <div className="inviteLink">
          <a href={url.href} target="_blank" rel="noreferrer">
            {local ? 'Open navigator' : 'Open invite'} <ArrowUpRight size={16} />
          </a>
          {navigator.clipboard && !copyError && (
            <button onClick={copy} aria-live="polite">
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copied' : local ? 'Copy code' : 'Copy link'}
            </button>
          )}
        </div>
        {!local && (copyError || !navigator.clipboard) && (
          <input
            className="challengeLink"
            readOnly
            aria-label="Invite link"
            value={url.href}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
      <div className="waitingRoom" role="status">
        <Radio size={18} /> Waiting for navigator…
      </div>
      {local && (
        <details>
          <summary>Playing on a phone?</summary>
          <p>
            Run <code>npm run play</code> and open the network address on the driver’s computer.
          </p>
        </details>
      )}
    </div>
  )
}

export function Lobby({
  room,
  exit,
  start,
  trip,
  challenge,
  target,
  invite,
  join,
}: {
  room: Room
  exit: () => void
  start: () => void
  challenge: string
  target?: number
  trip: (route?: string) => void
  invite: string | null
  join: boolean
}) {
  const [route, setRoute] = useState(challenge)
  const [roadTrip, setTrip] = useState(!!challenge)
  return (
    <div className="shade">
      <section className="panel lobby" role="dialog" aria-label="Co-op room">
        <div className="between">
          <h2>
            {join ? 'Join as navigator' : room.ready ? 'Navigator linked' : 'Invite a friend'}
          </h2>
          <button className="icon" autoFocus={!join} aria-label="Close room" onClick={exit}>
            <X size={18} />
          </button>
        </div>
        {challenge && roadTrip && route === challenge && !room.ready && (
          <div className="challengeName">
            {target === undefined ? 'Daily road trip' : goal(target)} · {challenge}
          </div>
        )}
        {!join && room.error && <p role="alert">{room.error}</p>}
        {join ? (
          <JoinForm room={room} invite={invite} />
        ) : room.ready ? (
          <div className="linked">
            {room.checked && (
              <div className="radioTest" role="status">
                <Radio size={18} /> Practice call received
              </div>
            )}
            <div className="modeChoice" role="group" aria-label="Choose game">
              <button aria-pressed={!roadTrip} onClick={() => setTrip(false)}>
                Classic
              </button>
              <button aria-pressed={roadTrip} onClick={() => setTrip(true)}>
                Road trip · 3 legs
              </button>
            </div>
            {roadTrip ? (
              <>
                <TripBrief />
                <div className="postcardCode">
                  <label htmlFor="tripRoute">
                    Route code{' '}
                    <small>
                      {route && !isRoute(route)
                        ? 'Use two letters and two digits'
                        : challenge && route === challenge
                          ? target === undefined
                            ? 'Daily trip resets at midnight IST'
                            : goal(target)
                          : 'Leave blank for a random route'}
                    </small>
                  </label>
                  <input
                    id="tripRoute"
                    placeholder="DL44"
                    maxLength={4}
                    value={route}
                    autoComplete="off"
                    onChange={(e) =>
                      setRoute(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                  />
                </div>
              </>
            ) : (
              <>
                <BrakeGuide />
                <p className="brakeHint">
                  Brake with <kbd>Space</kbd> or the on-screen pedal.
                </p>
              </>
            )}
            <button
              className="main full"
              disabled={roadTrip && !!route && !isRoute(route)}
              onClick={roadTrip ? () => trip(route || undefined) : start}
            >
              {roadTrip ? 'Start road trip' : 'Start drive'} <ArrowRight size={18} />
            </button>
          </div>
        ) : room.code ? (
          <Invitation room={room} />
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
  const x = (z: number) => 170 + (centre(road, z) - 7 * s.dir) * 6
  const y = (z: number) => 173 + (s.metres - z) * 0.83
  const line = Array.from({ length: 65 }, (_, i) => {
    const m = s.metres + (i - 12) * 5
    return x(m) + ',' + y(m)
  }).join(' ')
  const second = s.metres >= fog.update
  const distance = (second ? fog.return : fog.entry) - s.metres
  const status =
    s.phase === 'pause'
      ? 'Paused by driver'
      : s.phase === 'ready'
        ? s.retry
          ? 'Second chance'
          : 'Drive starting…'
        : s.seen
          ? 'Truck in sight'
          : distance > 0
            ? 'Fog in ' + distance + ' m'
            : s.metres < (second ? fog.dense : fog.first)
              ? 'Visibility dropping'
              : second
                ? 'Second bank'
                : 'First bank'
  return (
    <div className="routeView">
      <svg viewBox="0 0 340 216" className="map" aria-label="Upcoming highway and two fog banks">
        <defs>
          <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse" y={y(0) % 24}>
            <path d="M24 0H0V24" fill="none" stroke="#89aece" opacity=".12" />
          </pattern>
          <linearGradient id="mist" x2="0" y2="1">
            <stop stopColor="#7db3cc" stopOpacity=".09" />
            <stop offset=".5" stopColor="#97c9dc" stopOpacity=".45" />
            <stop offset="1" stopColor="#78bddb" stopOpacity=".1" />
          </linearGradient>
          <pattern
            id="fogStrokes"
            width="42"
            height="17"
            patternUnits="userSpaceOnUse"
            y={y(fog.entry) % 17}
          >
            <path
              d="M3 5h17m7 8h8"
              stroke="#a5dcdf"
              opacity=".22"
              strokeLinecap="round"
              strokeWidth="2"
            />
          </pattern>
        </defs>
        <rect width="340" height="216" fill="url(#grid)" />
        <polyline points={line} stroke="#627b86" strokeWidth="40" fill="none" />
        <polyline points={line} stroke="#203645" strokeWidth="36" fill="none" />
        <polyline
          points={line}
          stroke="#88a1b4"
          strokeWidth="2"
          fill="none"
          strokeDasharray="8 8"
          strokeDashoffset={-y(0)}
        />
        <rect y={y(fog.gap)} width="340" height={y(fog.entry) - y(fog.gap)} fill="url(#mist)" />
        <rect
          y={y(fog.gap)}
          width="340"
          height={y(fog.entry) - y(fog.gap)}
          fill="url(#fogStrokes)"
        />
        <rect width="340" height={y(fog.return)} fill="#85b3ce" opacity=".32" />
        <rect width="340" height={y(fog.return)} fill="url(#fogStrokes)" />
        {[fog.entry, fog.return].map((m) => (
          <path key={m} d={'M0 ' + y(m) + 'h340'} stroke="#84cfd1" strokeDasharray="5 5" />
        ))}
        <path
          d={
            'M' +
            x(s.metres) +
            ' 162L' +
            (x(s.metres + 64) + 26) +
            ' 112L' +
            (x(s.metres + 64) - 26) +
            ' 112Z'
          }
          fill="#ffc051"
          opacity=".12"
        />
        <g
          transform={`translate(${x(s.metres)} 173) rotate(${(Math.atan((heading(road, s.metres) * 6) / 0.83) * 180) / Math.PI})`}
        >
          <circle r="24" fill="#ffbd52" opacity=".18" />
          <circle r="24" stroke="#ffbd52" fill="none" opacity=".46" />
          <path d="M0 -17 11 12 0 7 -11 12Z" fill="#ffbd52" stroke="#1b232d" strokeWidth="2" />
        </g>
      </svg>
      <div className="routeStatus">
        <b>{status}</b>
        <span>{s.metres < 205 ? (s.dir > 0 ? 'Right' : 'Left') + ' bend' : 'Straight ahead'}</span>
      </div>
    </div>
  )
}

function Forecast({ info: s }: { info: Pick<Snapshot, 'speed' | 'limit'> }) {
  const { needed, margin } = previewStop(s.speed, s.limit)
  const extent = Math.max(s.limit, needed, 1)
  return (
    <div className={'forecast' + (margin < 0 ? ' short' : '')}>
      <div className="between">
        <label>In fog · {s.limit} m</label>
        <strong>
          {Math.abs(margin).toFixed(1)} m {margin < 0 ? 'short' : 'clear'}
        </strong>
      </div>
      <div className="distanceBar" aria-hidden="true">
        <div style={{ width: (100 * needed) / extent + '%' }} />
        <i style={{ left: (100 * s.limit) / extent + '%' }} />
      </div>
      <p>
        With a 1 s delay, stopping takes <b>{needed.toFixed(1)} m</b>.
      </p>
    </div>
  )
}

export function Navigator({ room, exit }: { room: Room; exit: () => void }) {
  const s = room.remote
  const [sent, setSent] = useState<Warning | null>(null)
  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(() => setSent(null), 800)
    return () => clearTimeout(timer)
  }, [sent])
  function alertDriver(w: Warning) {
    if (room.send(w)) setSent(w)
  }
  if (s?.result && s.trip)
    return (
      <TripBoard
        standing={room.standing}
        trip={s.trip}
        event={s.result}
        exit={exit}
        code={room.code}
        linked={room.ready}
      />
    )
  if (s?.result)
    return (
      <Replay
        variant={s.variant ?? 0}
        room={room}
        event={s.result}
        previous={s.previous}
        call={s.call}
        exit={exit}
      />
    )
  const right = (s?.dir ?? 1) > 0
  const bend = right ? 'Bend right' : 'Bend left'
  const locked = !!sent || s?.phase !== 'drive' || s.seen
  const short = !!s && !s.seen && previewStop(s.speed, s.limit).margin < 0
  return (
    <div className={'navigator' + (s?.trip ? ' tripPhone' : '')}>
      <section className={s ? 'guidance' : ''}>
        <div className="between">
          <button className="icon" aria-label="Leave room" onClick={exit}>
            <ArrowLeft size={17} />
          </button>
          <label>Navigator{!s && ' · ' + room.code}</label>
        </div>
        {!s ? (
          <div className="standby">
            <div className="radioBadge">
              <Radio size={34} />
            </div>
            <h2>You're connected</h2>
            <p>
              Warn the driver when the forecast says <b>short</b>. On a road trip, read each sign
              instruction aloud.
            </p>
            <div className="practice">
              <label>Radio check · 70 km/h</label>
              <Forecast info={{ speed: 70, limit: firstRoad.visibility }} />
              <button
                className={room.checked ? 'testSent full' : 'main full'}
                onClick={room.checkRadio}
                disabled={room.checked}
              >
                {room.checked ? (
                  <>
                    <Check size={18} /> Practice call sent
                  </>
                ) : (
                  <>
                    <OctagonAlert size={19} /> Test “Slow down”
                  </>
                )}
              </button>
            </div>
            <div className="caption" role="status">
              Waiting for driver to start
            </div>
          </div>
        ) : (
          <>
            <div className="reading">
              <div>
                <label>Speed</label>
                <b>{s.speed} km/h</b>
              </div>
              <div>
                <label>Visible now</label>
                <b>{s.visibility} m</b>
              </div>
            </div>
            {s.trip ? (
              <TripClue
                trip={s.trip}
                metres={s.metres}
                phase={s.phase}
                seen={s.seen}
                locked={locked}
                send={alertDriver}
                sent={sent}
              />
            ) : (
              <Route info={s} />
            )}
            {s.seen ? (
              <div className="caption" role="status">
                Radio off until the next drive
              </div>
            ) : (
              <>
                <Forecast key={s.metres < fog.update ? 1 : 2} info={s} />
                <div className="pings">
                  {!s.trip && (
                    <>
                      <button
                        className="minor"
                        disabled={locked || s.metres >= 205}
                        onClick={() => alertDriver(bend)}
                      >
                        {sent === bend ? (
                          <Check />
                        ) : right ? (
                          <CornerDownRight />
                        ) : (
                          <CornerDownLeft />
                        )}
                        {bend}
                      </button>
                      <button
                        className="minor"
                        disabled={locked}
                        onClick={() => alertDriver('Fog ahead')}
                      >
                        {sent === 'Fog ahead' ? <Check /> : <CloudFog />}
                        Fog ahead
                      </button>
                    </>
                  )}
                  <button
                    className={'main' + (short ? '' : ' standbyBrake')}
                    disabled={locked}
                    onClick={() => alertDriver('Slow down')}
                  >
                    {sent === 'Slow down' ? <Check /> : <OctagonAlert />}
                    Slow down
                  </button>
                </div>
                <div className="callStatus" role="status">
                  {sent && (!s.trip || sent === 'Slow down') ? 'Sent · ' + sent : null}
                </div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}
