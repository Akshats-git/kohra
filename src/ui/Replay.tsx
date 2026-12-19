import { useState, useEffect } from 'react'
import {
  Play,
  Pause,
  RotateCcw,
  House,
  Shuffle,
  Radio,
  Columns2,
  Send,
  Sparkles,
  Download,
} from 'lucide-react'
import type { Callout, Guess } from '../net/protocol'
import { brakeLabel, comparisonSpeed } from '../game/comparison'
import { stopping, toKmh, type Encounter } from '../game/drive'
import { checkedReview, inspect, lessons, type Review } from '../game/review'
import { RoomActivity } from './RoomActivity'
import { SplitReplay, type Pair } from './SplitReplay'
import type { Room } from '../net/useRoom'
import { Prediction } from './Prediction'
import { driveCard } from './driveCard'
import './replay.css'

type Run = ReturnType<typeof stopping>

function Lane({
  event,
  run,
  time,
  title,
  alt = false,
}: {
  event: Encounter
  run: Run
  time: number
  title: string
  alt?: boolean
}) {
  const pos = run.at(time)
  const done = time >= run.duration
  const rolling = event.speed * (event.reaction ?? Infinity)
  const brake = rolling < event.visibility
  const percent = (m: number) => (100 * m) / event.visibility + '%'
  const braking = brake && time >= event.reaction!
  return (
    <div className={'lane' + (alt ? ' alt' : '')}>
      <div className="between">
        <b>
          {title} · {Math.round(toKmh(event.speed))} km/h
        </b>
        <span className={done ? (run.hit ? 'bad' : 'good') : ''}>
          {done
            ? run.hit
              ? 'Impact at ' + Math.round(toKmh(run.impact)) + ' km/h'
              : run.margin.toFixed(1) + ' m clear'
            : (braking ? 'Braking' : 'Coasting') + ' · ' + Math.round(toKmh(pos.speed)) + ' km/h'}
        </span>
      </div>
      <div className="track" aria-hidden="true">
        <div className="path">
          <div className="trail" style={{ width: percent(Math.min(rolling, pos.metres)) }} />
          {brake && <i className="brakeMark" style={{ left: percent(rolling) }} />}
          {braking && (
            <div
              className="trail decel"
              style={{ left: percent(rolling), width: percent(Math.max(0, pos.metres - rolling)) }}
            />
          )}
          <svg viewBox="0 0 42 20" className="miniCar" style={{ left: percent(pos.metres) }}>
            <path fill="currentColor" d="M1 3Q2 0 6 0H32Q41 0 41 5V15Q41 20 32 20H6Q1 20 1 17Z" />
            <path
              fill="#172835"
              d="M8 3L14 4V16L8 17ZM25 4L31 2Q35 10 31 18L25 16ZM12 1H29L22 3H15ZM12 19H29L22 17H15Z"
            />
            <path fill="none" stroke="#fff" opacity=".52" d="M5 2H9M5 18H9M33 3H38M33 17H38" />
            <path d="M40 4V7M40 13V16" stroke="#fff" strokeWidth="2" />
            <path d="M2 3V7M2 13V17" stroke={braking ? '#ff4731' : '#812d26'} strokeWidth="3" />
          </svg>
          <svg viewBox="0 0 64 22" className="miniTruck">
            <rect x="44" y="1" width="19" height="20" rx="3" fill="#e28941" />
            <path fill="#223747" d="M50 1H57L59 4H50ZM50 21H57L59 18H50ZM56 5H61V17H56Z" />
            <rect width="47" height="22" rx="1" fill="#a1b4bd" />
            <path d="M3 2H45V20H3Z" stroke="#758996" fill="none" />
            {Array.from({ length: 9 }, (_, i) => (
              <path key={i} stroke="#798c99" strokeWidth="2" d={`M${7 + i * 4} 3v16`} />
            ))}
            <path d="M1 2V7M1 15V20" stroke="#ff6249" strokeWidth="3" />
          </svg>
        </div>
      </div>
    </div>
  )
}

function Comparison({
  event,
  previous,
  variant,
  call,
  room,
  pair,
}: {
  event: Encounter
  previous: Encounter | null
  variant: number
  call: Callout | null
  room: Room
  pair?: Pair
}) {
  const [solo, setSolo] = useState<Guess | null>(null)
  const [film, setFilm] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const shared = room.shared
  const [speed, setSpeed] = useState(() => comparisonSpeed(event, call))
  const [hypothesis, setHypothesis] = useState(false)
  const [compareDrives, setCompareDrives] = useState(!!previous)
  const recorded = compareDrives ? previous : null
  const original = stopping(event)
  const alternative = recorded ?? {
    ...event,
    speed: speed / 3.6,
    reaction: hypothesis ? 1 : event.reaction,
  }
  const other = stopping(alternative)
  const duration = Math.max(original.duration, other.duration)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [finished, setFinished] = useState(!playing)
  const t = finished ? duration : time
  useEffect(() => {
    if (!playing) return
    let frame = 0
    let previous = performance.now()
    // Long, very slow approaches play faster. The clock always shows simulation seconds.
    const advance = (now: number) => {
      const step = Math.max(0, now - previous) * 0.001 * Math.max(1, duration / 8)
      previous = now
      setTime((value) => Math.min(duration, value + step))
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [playing, duration])
  useEffect(() => {
    if (playing && time >= duration) {
      setPlaying(false)
      setFinished(true)
    }
  }, [playing, time, duration])
  function seek(value: number) {
    setPlaying(false)
    setFinished(value >= duration)
    setTime(value)
  }
  function replay() {
    setTime(0)
    setFinished(false)
    setPlaying(true)
  }
  useEffect(() => {
    if (!shared) return
    setCompareDrives(shared.mode === 'previous')
    if (shared.mode === 'speed') {
      setSpeed(shared.speed)
      setHypothesis(shared.hypothesis)
    }
    setSent(true)
    if (pair) setFilm(true)
    replay()
  }, [shared, pair])
  useEffect(() => {
    if (!sending) return
    const timer = setTimeout(() => setSending(false), 1800)
    return () => clearTimeout(timer)
  }, [sending])
  const transport = (
    <div className="transport">
      <button className="icon" onClick={replay} aria-label="Replay both">
        <RotateCcw size={16} />
      </button>
      <button
        className="icon"
        onClick={() => {
          if (finished) replay()
          else setPlaying(!playing)
        }}
        aria-label={playing ? 'Pause replay' : 'Play replay'}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <input
        type="range"
        aria-label="Replay time"
        min="0"
        max={duration}
        step="any"
        value={t}
        aria-valuetext={t.toFixed(2) + ' seconds'}
        onChange={(e) => seek(Number(e.target.value))}
      />
      <output>{t.toFixed(2)} s</output>
    </div>
  )
  if (film && pair)
    return (
      <SplitReplay
        pair={pair}
        event={event}
        other={alternative}
        time={t}
        hypothesis={hypothesis}
        recordedPair={!!recorded}
        close={() => {
          setFilm(false)
          seek(duration)
        }}
      >
        {transport}
      </SplitReplay>
    )
  return (
    <div className="comparison">
      {previous && (
        <div className="compareModes" role="group" aria-label="Replay comparison">
          <button
            aria-pressed={compareDrives}
            onClick={() => {
              setCompareDrives(true)
              replay()
            }}
          >
            Both drives
          </button>
          <button
            aria-pressed={!compareDrives}
            onClick={() => {
              setCompareDrives(false)
              replay()
            }}
          >
            What if
          </button>
        </div>
      )}
      <div className="between replayKey">
        <span>Coasting</span>
        <span>Braking</span>
        <b>{event.visibility} m visible</b>
      </div>
      <Lane run={original} event={event} title={recorded ? 'This drive' : 'Your run'} time={t} />
      <Lane
        run={other}
        event={alternative}
        alt
        title={
          recorded
            ? 'Last drive'
            : hypothesis
              ? '1 s delay'
              : call?.speed === speed && speed !== Math.round(toKmh(event.speed))
                ? 'At call'
                : 'What if'
        }
        time={t}
      />
      {transport}
      {recorded ? (
        <div className="brakeTimes">
          <span>
            This drive <b>{brakeLabel(event)}</b>
          </span>
          <span>
            Last drive <b>{brakeLabel(recorded)}</b>
          </span>
        </div>
      ) : (
        <>
          <div className="adjust">
            <label htmlFor="speed">What if · {speed} km/h</label>
            <input
              id="speed"
              type="range"
              min="5"
              max="100"
              value={speed}
              onChange={(e) => {
                setSpeed(Number(e.target.value))
                seek(duration)
              }}
            />
          </div>
          {event.reaction === null && (
            <button
              className="assume"
              onClick={() => {
                setHypothesis(!hypothesis)
                replay()
              }}
            >
              {hypothesis ? 'Restore no brake input' : 'Try a 1 s delay in the comparison'}
            </button>
          )}
          <div className="caption">
            {hypothesis
              ? 'Hypothetical brake · Second car only'
              : event.reaction === null
                ? 'Neither car brakes'
                : 'Same brake delay · ' + event.reaction.toFixed(2) + ' s'}{' '}
            · 5 m/s² braking
          </div>
        </>
      )}
      <div className="compareActions">
        {pair ? (
          <button
            className="viewPair"
            onClick={() => {
              setFilm(true)
              replay()
            }}
          >
            <Columns2 size={17} />
            Watch in 3D
          </button>
        ) : (
          <button
            className="viewPair"
            disabled={sending}
            onClick={() => {
              setSent(false)
              setSending(
                room.send(recorded ? { mode: 'previous' } : { mode: 'speed', speed, hypothesis }),
              )
            }}
          >
            <Send size={16} />
            {sending
              ? sent
                ? 'Playing on driver’s screen'
                : 'Sending…'
              : 'Play on driver’s screen'}
          </button>
        )}
        <Prediction
          event={event}
          previous={previous}
          variant={variant}
          call={call}
          room={room}
          solo={solo}
          setSolo={setSolo}
        />
      </div>
    </div>
  )
}

export function Replay({
  event,
  previous,
  variant,
  again,
  retry,
  exit,
  pair,
  room,
  call,
}: {
  event: Encounter
  previous: Encounter | null
  variant: number
  again?: () => void
  retry?: () => void
  exit: () => void
  room: Room
  pair?: Pair
  call: Callout | null
}) {
  const guest = !pair
  const [saveError, setSaveError] = useState(false)
  useEffect(() => {
    if (previous) document.fonts.load('italic 800 54px "Barlow Condensed"').catch(() => {})
  }, [previous])
  const [coach, setCoach] = useState<Review>(() => ({
    lesson: inspect(event).lesson,
    source: 'local',
  }))
  useEffect(() => {
    if (guest) return
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    fetch('/api/review', {
      method: 'POST',
      body: JSON.stringify(event),
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((r) => {
        if (checkedReview(r, event)) setCoach(r)
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [event, guest])
  const run = stopping(event)
  return (
    <div className="shade results">
      <section className="panel report" aria-label="Drive replay">
        <div className="between reportHeader">
          <label>Braking replay</label>
          {room.activity && room.activity.decisions.length > 0 && (
            <RoomActivity log={room.activity} role={room.role} probe={room.probe} />
          )}
          {previous && (
            <button
              className="icon saveDrives"
              title="Save both recorded drives as a PNG"
              aria-label="Save both recorded drives as a PNG"
              onClick={() => {
                const url = driveCard(previous, event, call)
                setSaveError(!url)
                if (!url) return
                const link = document.createElement('a')
                link.download = 'kohra-two-drives.png'
                link.href = url
                link.click()
              }}
            >
              <Download size={18} />
              <span>Save drives</span>
            </button>
          )}
          <button className="icon" aria-label="Main menu" onClick={exit}>
            <House size={18} />
          </button>
        </div>
        <div className="outcome">
          {saveError && <p role="alert">Image export unavailable on this device.</p>}
          <h2>{run.hit ? 'Collision' : 'Stopped in time'}</h2>
          <div className={run.hit ? 'bad' : 'good'}>
            {run.hit
              ? 'Impact at ' + Math.round(toKmh(run.impact)) + ' km/h'
              : run.margin.toFixed(1) + ' m clear'}
          </div>
          <p>
            {event.reaction === null ? (
              'You never hit the brake. Your car coasted all the way to the truck.'
            ) : (
              <>
                You travelled <b>{(event.speed * event.reaction).toFixed(1)} m</b> before braking. A
                full stop needed <b>{run.needed.toFixed(1)} m</b> in total. You had{' '}
                <b>{event.visibility} m</b>.
              </>
            )}
          </p>
          {call && (
            <div className="radioLog">
              <span>
                <Radio size={15} />
                {call.text}
                {call.lead !== undefined && ' · ' + call.lead.toFixed(1) + ' s before sight'}
              </span>
              <b>
                {call.speed} → {Math.round(toKmh(event.speed))} km/h at sight
              </b>
            </div>
          )}
        </div>
        <Comparison
          variant={variant}
          event={event}
          previous={previous}
          call={call}
          room={room}
          pair={pair}
        />
        <div className="tip" aria-live="polite">
          <label>
            {coach.source === 'local'
              ? 'Debrief'
              : coach.source === 'lambda'
                ? 'Debrief · AWS Lambda'
                : 'Debrief · Amazon Bedrock'}
          </label>
          {coach.line && (
            <blockquote>
              <Sparkles size={14} aria-hidden="true" />
              <span>{coach.line}</span>
            </blockquote>
          )}
          <p>{lessons[coach.lesson]}</p>
        </div>
        {guest ? (
          <p className="waiting">Waiting for the driver to retry…</p>
        ) : (
          <div className="driveChoices">
            <button className="main" onClick={retry}>
              <RotateCcw size={17} />
              <span>
                Second chance<small>Same road</small>
              </span>
            </button>
            <button className="minor" onClick={again}>
              <Shuffle size={16} />
              New road
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
