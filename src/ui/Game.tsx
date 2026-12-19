import { Trip, gateAt, stops, toLock, type Lane } from '../game/trip'
import { goal, readChallenge } from '../game/routeChallenge'
import { DailyRoute, LanePicker, TripBoard } from './Trip'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CloudFog,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
  CircleHelp,
  ArrowUpRight,
  RotateCcw,
  Users,
  UserRound,
  Radio,
  Cloud,
} from 'lucide-react'
import { Drive, fog, neutral, nextRoad, stopping, toKmh, type Controls } from '../game/drive'
import type { SplitFrame } from '../game/comparison'
import { Motor } from '../game/audio'
import { Replay } from './Replay'
import { BrakeGuide, Lobby, Navigator } from './Room'
import { BuiltOnAws } from './Architecture'
import { useRoom } from '../net/useRoom'
import {
  snapshot,
  validWarning,
  receivedCall,
  callSummary,
  type ReceivedCall,
  type Phase,
} from '../net/protocol'

const motor = new Motor()
const keys: Record<string, keyof Controls> = {
  ArrowUp: 'gas',
  KeyW: 'gas',
  ArrowDown: 'brake',
  KeyS: 'brake',
  Space: 'brake',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
}
function read(d: Drive) {
  return {
    speed: Math.round(toKmh(d.speed)),
    visibility: Math.round(d.visibility),
    sight: !!d.sight,
    braking: d.braking,
    edge: d.edge,
    metres: Math.floor(d.metres),
    done: d.done,
    hit: d.done && !!d.sight && stopping(d.sight).hit,
    gap: d.remaining.toFixed(1),
  }
}
function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" width={34} height={32} alt="" /> Kohra
    </div>
  )
}

function Gauge({ speed }: { speed: number }) {
  return (
    <div className="speed">
      <svg viewBox="0 0 200 150" aria-hidden="true">
        <path d="M20 133 A86 86 0 1 1 180 133" fill="none" stroke="#96b5ca44" strokeWidth="2" />
        {Array.from({ length: 46 }, (_, i) => (
          <path
            key={i}
            d={i % 5 ? 'M100 19v5' : 'M100 17v11'}
            strokeWidth={i % 5 ? 1.6 : 2.3}
            transform={'rotate(' + (-110 + (220 * i) / 45) + ' 100 101)'}
            stroke={i * 2 > speed ? '#c7d9e268' : '#ffc051'}
          />
        ))}
      </svg>
      <span>{speed}</span>
      <small>km/h</small>
    </div>
  )
}

export function Game() {
  const drive = useRef(new Drive())
  const input = useRef(neutral())
  const active = useRef(new Map<string, keyof Controls>())
  const pair = useRef<SplitFrame | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<Phase>('menu')
  const state = useRef<Phase>('menu')
  const radio = useRef<ReceivedCall | null>(null)
  const room = useRoom((text) => {
    const d = drive.current
    if (state.current !== 'drive' || d.sight) return false
    if (!validWarning(text, d.trip?.view(d.metres))) return false
    if (validWarning(text)) radio.current = receivedCall(d, radio.current, text)
    motor.cue(770, 0.3)
    return true
  })
  const [invite] = useState(() => {
    const pin = new URL(location.href).searchParams.get('room')
    return pin && /^[0-9]{6}$/.test(pin) ? pin : null
  })
  const [challenge, setChallenge] = useState('')
  const [friend] = useState(() => readChallenge(location.search))
  const [modal, setModal] = useState<'host' | 'join' | null>(invite ? 'join' : null)
  const [scene, setScene] = useState<typeof import('../scene/highway')>()
  const guest = room.role === 'guide'
  const [hud, setHud] = useState(read(drive.current))
  const [sound, setSound] = useState(false)
  const [help, setHelp] = useState(false)
  const [aws, setAws] = useState(false)
  const [count, setCount] = useState(3)
  const [error, setError] = useState<'webgl' | 'load' | null>(null)
  const [held, setHeld] = useState(neutral)
  const readyAt = useRef(0)
  const linked = useRef(false)
  linked.current = room.ready
  useEffect(() => {
    if (invite) {
      history.replaceState({}, '', location.pathname)
      room.open(invite)
    }
  }, [invite])

  // A QR invite can join, reconnect and replay without downloading Three.js.
  const needsScene = !guest && !(invite && modal === 'join')
  useEffect(() => {
    if (needsScene && !scene) {
      import('../scene/highway').then(setScene).catch(() => setError('load'))
    }
  }, [needsScene, scene])
  useEffect(() => {
    if (room.role !== 'driver' || phase === 'menu') return
    // A timer can fire after move() updates the ref but before React cleans
    // up this effect. Only the effect for the new phase may publish it.
    const send = () => {
      if (phase !== state.current) return
      room.send(snapshot(drive.current, phase, callSummary(drive.current, radio.current)))
    }
    send()
    if (phase !== 'drive') return
    const interval = setInterval(send, 200)
    return () => clearInterval(interval)
  }, [phase, room.role])
  const release = () => {
    active.current.clear()
    input.current = neutral()
    setHeld(neutral())
  }
  function move(next: Phase) {
    // A key or pedal already down at the end of the countdown stays down.
    // Every other transition (including pause or lost focus) releases inputs.
    if (!(state.current === 'ready' && next === 'drive')) release()
    state.current = next
    setPhase(next)
    if (next !== 'drive') motor.roll(0)
  }
  useEffect(() => {
    if (
      drive.current.trip &&
      !room.ready &&
      (state.current === 'drive' || state.current === 'ready') &&
      !drive.current.done
    )
      move('pause')
  }, [room.ready])
  function start(mode: 'first' | 'new' | 'retry' | Trip = 'first') {
    setModal(null)
    radio.current = null
    room.clearRound()
    drive.current =
      mode instanceof Trip
        ? new Drive(mode.road, mode)
        : mode === 'retry'
          ? drive.current.retry()
          : new Drive(mode === 'new' ? nextRoad() : undefined)
    setHud(read(drive.current))
    readyAt.current = performance.now()
    setCount(3)
    motor.cue(390)
    move('ready')
  }
  function exit() {
    room.leave()
    setChallenge('')
    setModal(null)
    drive.current = new Drive()
    move('menu')
  }
  function host(route = '') {
    setChallenge(route)
    setModal('host')
    room.open()
  }
  function selectLane(lane: Lane) {
    const d = drive.current
    if (state.current === 'drive' && d.trip?.choose(d.metres, lane)) {
      motor.cue(520, 0.09)
      setHud(read(d))
    }
  }
  function action(key: keyof Controls, source: string, down: boolean) {
    if ((state.current !== 'drive' && state.current !== 'ready') || drive.current.done) return
    if (down && (key === 'left' || key === 'right')) selectLane(key === 'left' ? 0 : 1)
    if (key === 'brake' && down) drive.current.commitBrake()
    if (down) active.current.set(source, key)
    else active.current.delete(source)
    input.current[key] = [...active.current.values()].includes(key)
    setHeld({ ...input.current })
  }
  function pedal(key: keyof Controls) {
    const up = (e: React.PointerEvent) => action(key, String(e.pointerId), false)
    return {
      className: 'pedal ' + key + (held[key] ? ' held' : ''),
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        action(key, String(e.pointerId), true)
      },
      onPointerUp: up,
      onLostPointerCapture: up,
      onPointerCancel: up,
    }
  }
  useEffect(() => {
    if (!needsScene || !scene) return
    let view: ReturnType<typeof scene.highway>
    try {
      view = scene.highway(canvas.current!)
    } catch (e) {
      console.error(e)
      setError('webgl')
      return
    }
    let frame = 0,
      previous = performance.now(),
      lastHUD = 0,
      lastDraw = 0,
      previousCount = 3,
      finishTime = 0
    const animate = (now: number) => {
      const delta = Math.max(0, Math.min(0.1, (now - previous) / 1000))
      previous = now
      const p = state.current,
        d = drive.current
      if (p === 'ready') {
        const n = 3 - Math.floor((now - readyAt.current) / 1000)
        if (n !== previousCount) {
          motor.cue(n > 0 ? 390 : 680)
          previousCount = n
        }
        if (n <= 0) move('drive')
        else setCount(n)
      }
      if (p === 'drive' && !d.done) {
        const seen = !!d.sight
        const before = d.metres
        d.advance(delta, input.current)
        if (d.trip) {
          const i = gateAt(before)
          if (i >= 0 && toLock(i, before) > 0 && toLock(i, d.metres) <= 0)
            motor.cue(d.trip.marks[i] === 1 ? 910 : 215, 0.25)
        }
        if (!seen && d.sight) motor.cue(185, 0.35)
        if (now - lastHUD >= 50 || seen !== !!d.sight || d.done) {
          setHud(read(d))
          const braking = d.sight ? d.braking : input.current.brake
          motor.roll(
            d.done ? 0 : d.speed,
            braking,
            d.edge,
            !d.sight && !braking && input.current.gas,
            d.sight ? undefined : d,
          )
          lastHUD = now
        }
        if (d.done && d.sight) {
          finishTime = now
          release()
          const run = stopping(d.sight)
          if (run.hit) motor.impact(run.impact)
          else motor.cue(570, 0.5)
        }
      }
      const settling = d.done ? (now - finishTime) / 1000 : 0
      if (p === 'drive' && settling > 0.95) move('result')
      if (p === 'result' && pair.current) view.drawPair(d, pair.current)
      else if (p === 'drive' || p === 'ready' || (p !== 'result' && now - lastDraw > 65)) {
        view.draw(d, p === 'menu', now / 1000, settling)
        lastDraw = now
      }
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    const suspend = () => {
      if (state.current === 'drive' || state.current === 'ready')
        move(drive.current.done ? 'result' : 'pause')
    }
    const press = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) {
        if (state.current === 'drive' || state.current === 'ready') suspend()
        else if (state.current === 'pause' && (!drive.current.trip || linked.current)) move('drive')
        else setHelp(false)
      }
      if ((state.current === 'drive' || state.current === 'ready') && keys[e.code]) {
        e.preventDefault()
        if (!e.repeat) action(keys[e.code], e.code, true)
      }
    }
    const lift = (e: KeyboardEvent) => {
      if (keys[e.code]) action(keys[e.code], e.code, false)
    }
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', lift)
    document.addEventListener('visibilitychange', suspend)
    window.addEventListener('blur', suspend)
    return () => {
      cancelAnimationFrame(frame)
      view.dispose()
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', lift)
      document.removeEventListener('visibilitychange', suspend)
      window.removeEventListener('blur', suspend)
    }
  }, [needsScene, scene])
  const d = drive.current
  const trip = d.trip
  const picking = !!trip && gateAt(hud.metres) >= 0
  const volume = (
    <button
      className="icon"
      aria-label={sound ? 'Mute' : 'Enable sound'}
      onClick={() => {
        motor.set(!sound)
        setSound(motor.enabled)
        motor.cue(390)
      }}
    >
      {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  )
  return (
    <main>
      <canvas ref={canvas} className="world" aria-label="First person view of the highway" />
      <div className="vignette" />
      {phase === 'menu' && !guest && (
        <div className="menu" inert={Boolean(modal || help || error || aws)}>
          <header>
            <Brand />
            <div className="actions">
              <button className="help" onClick={() => setHelp(true)}>
                <CircleHelp size={17} />
                How to play
              </button>
              {volume}
            </div>
          </header>
          <div className="hero">
            {friend ? (
              <button className="dailyRoute" disabled={!scene} onClick={() => host(friend.route)}>
                <Users size={17} /> {goal(friend.target)} <b>{friend.route}</b>
                <ArrowRight size={16} />
              </button>
            ) : (
              <DailyRoute disabled={!scene} host={host} />
            )}
            <h1>KOHRA</h1>
            <h3>One drives. One guides.</h3>
            <p>
              {friend
                ? 'A friend challenged you to three legs in the fog. Host on a laptop and pair a phone.'
                : 'Beat Delhi’s winter fog. Drive on a laptop while a friend calls the signs and fog ahead by phone.'}
            </p>
            <div className="choices">
              <button className="main" disabled={!scene} onClick={() => host(friend?.route)}>
                <Users size={19} />
                {friend ? 'Host ' + friend.route : 'Host a drive'}
              </button>
              <button className="minor" onClick={() => setModal('join')}>
                Join room
                <ArrowRight size={18} />
              </button>
              <button className="solo" disabled={!scene} onClick={() => start()}>
                <UserRound size={17} />
                Drive solo
              </button>
            </div>
            <button className="footerLink awsLink" onClick={() => setAws(true)}>
              <Cloud size={15} /> Built on AWS · See how
            </button>
          </div>
          <footer>
            <div>
              <span className="route">NH 44</span> Towards Delhi <ArrowUpRight size={15} />
            </div>
            <div>
              <CloudFog size={19} /> Patchy fog <span className="dot" /> Two fog banks
            </div>
          </footer>
        </div>
      )}
      {guest ? (
        <Navigator room={room} exit={exit} />
      ) : (
        modal && (
          <Lobby
            join={modal === 'join'}
            challenge={challenge}
            target={friend?.target}
            room={room}
            exit={exit}
            start={() => start()}
            trip={(route) => start(new Trip([], 0, route))}
          />
        )
      )}
      {(phase === 'drive' || phase === 'ready') && (
        <div className={'cockpit' + (trip ? ' onTrip' : '') + (hud.done ? ' finished' : '')}>
          <div className="glass" aria-hidden="true" />
          <div className="dashShell" aria-hidden="true" />
          <header>
            <Brand />
            <div className="actions">
              {volume}
              <button
                className="icon"
                aria-label="Pause"
                disabled={hud.done}
                onClick={() => move('pause')}
              >
                <Pause size={19} />
              </button>
            </div>
          </header>
          <div className="sight">
            <CloudFog size={20} />
            {hud.visibility} m <span>visibility</span>
          </div>
          {room.code && (!trip || !room.ready) && (
            <span className="paired">
              <Radio size={15} /> {room.ready ? 'Linked' : 'Rejoin'} · {room.code}
            </span>
          )}
          {phase === 'drive' &&
            room.warning &&
            validWarning(room.warning, trip?.view(hud.metres)) &&
            !hud.sight && (
              <div className="call" role="status">
                <Radio size={16} /> {room.warning}
              </div>
            )}
          {room.error && <span className="paired">Offline · Driving solo</span>}
          {phase === 'ready' ? (
            <div className="count">
              <h2>{count}</h2>
              <b>
                {trip
                  ? `Leg ${trip.leg + 1} · ${stops[trip.leg]}`
                  : drive.current.previous
                    ? 'Second chance'
                    : 'Two fog banks ahead'}
              </b>
              <span>
                {trip
                  ? 'Listen for two signs · Tap or use A / D'
                  : drive.current.previous
                    ? 'Same road · Same fog · Try a new approach'
                    : 'Brake when the truck appears.'}
              </span>
            </div>
          ) : picking && trip ? (
            <>
              <LanePicker trip={trip} metres={hud.metres} select={selectLane} />
              {hud.speed === 0 && <div className="stalled">Accelerate to continue</div>}
            </>
          ) : (
            <div className="notice" role="status">
              {hud.done ? (
                hud.hit ? (
                  <strong>Impact · {hud.speed} km/h</strong>
                ) : (
                  <b>{hud.gap} m clear</b>
                )
              ) : hud.sight ? (
                <strong>{hud.braking ? 'Braking' : 'Brake now'}</strong>
              ) : hud.speed === 0 ? (
                'Accelerate to continue'
              ) : trip ? (
                'Watch for an obstacle · Be ready to brake'
              ) : hud.edge ? (
                'Return to your lane'
              ) : hud.metres < fog.entry ? (
                'Cruise on · Hold brake to slow'
              ) : hud.metres < fog.first ? (
                'First fog bank'
              ) : hud.metres >= fog.update && hud.metres < fog.gap ? (
                'Visibility rising'
              ) : hud.metres >= fog.return && hud.metres < fog.dense ? (
                'Fog closing in'
              ) : (
                ''
              )}
            </div>
          )}
          <div className={'dashboard' + (hud.braking || held.brake ? ' slowing' : '')}>
            <div className="wheel">
              <button {...pedal('left')} aria-label="Steer left">
                <ChevronLeft />
              </button>
              <button {...pedal('right')} aria-label="Steer right">
                <ChevronRight />
              </button>
            </div>
            <Gauge speed={hud.done ? 0 : hud.speed} />
            <div className="feet">
              <button {...pedal('brake')}>
                Brake<small>Space</small>
              </button>
              <button {...pedal('gas')}>
                Gas<small>W</small>
              </button>
            </div>
          </div>
        </div>
      )}
      {phase === 'pause' && (
        <div className="shade">
          <section className="panel">
            <label>{trip ? `Road trip · ${stops[trip.leg]}` : 'NH 44 · Towards Delhi'}</label>
            <h2>Paused</h2>
            {trip && !room.ready && (
              <p>
                {room.code
                  ? `Reconnect the phone using room ${room.code}.`
                  : 'Connection lost. Return to the menu to host a new room.'}
              </p>
            )}
            <button
              className="main full"
              disabled={!!trip && !room.ready}
              onClick={() => move('drive')}
            >
              <Play size={17} />
              Resume
            </button>
            {!trip && (
              <button className="minor full" onClick={() => start('new')}>
                <RotateCcw size={17} />
                Restart
              </button>
            )}
            <button className="textbutton" onClick={exit}>
              Main menu
            </button>
          </section>
        </div>
      )}
      {phase === 'result' && trip && d.sight && (
        <TripBoard
          trip={trip.view(d.metres, d.sight)}
          event={d.sight}
          code={room.code}
          linked={room.ready}
          exit={exit}
          standing={room.standing}
          friend={friend}
          advance={(repeat) => start(trip.next(d.sight!, repeat))}
        />
      )}
      {phase === 'result' && !trip && drive.current.sight && (
        <Replay
          room={room}
          pair={pair}
          call={callSummary(drive.current, radio.current)}
          event={drive.current.sight}
          variant={drive.current.variant}
          previous={drive.current.previous?.event ?? null}
          retry={() => start('retry')}
          again={() => start('new')}
          exit={exit}
        />
      )}
      {aws && <BuiltOnAws close={() => setAws(false)} />}
      {help && (
        <div className="shade">
          <section className="panel briefing" role="dialog" aria-label="How to play">
            <div className="between">
              <label>Driver briefing</label>
              <button className="icon" onClick={() => setHelp(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <h2>How to play</h2>
            <p>
              Stop before the truck. Drive solo or host a room so a friend can warn you about the
              fog ahead.
            </p>
            <BrakeGuide />
            <div className="lines">
              <div>
                <b>Steer</b>
                <span>A / D or ← →</span>
              </div>
              <div>
                <b>Brake</b>
                <span>Space or ↓</span>
              </div>
              <div>
                <b>Accelerate</b>
                <span>W or ↑</span>
              </div>
            </div>
            <p>
              Use the keys or on-screen controls. After the drive, try the same road again and
              compare both runs.
            </p>
            <p className="caption">Simplified simulation · No real-world speed advice</p>
            <button className="main full" onClick={() => setHelp(false)}>
              Got it
              <ArrowRight size={18} />
            </button>
          </section>
        </div>
      )}
      {error && !guest && !modal && (
        <div className="shade">
          <section className="panel">
            {error === 'load' ? (
              <>
                <h2>Highway unavailable</h2>
                <p>Check your connection to the game server and reload to drive.</p>
                <button className="minor full" onClick={() => location.reload()}>
                  Reload
                </button>
              </>
            ) : (
              <>
                <h2>WebGL unavailable</h2>
                <p>
                  Enable hardware acceleration or open this game in a browser with WebGL 2 support.
                </p>
              </>
            )}
            <button className="main full" onClick={() => setModal('join')}>
              Join as navigator
            </button>
          </section>
        </div>
      )}
    </main>
  )
}
