import { useState, useEffect } from 'react'
import { Play, RotateCcw, House, ArrowRight } from 'lucide-react'
import type { Callout } from '../net/protocol'
import { comparisonSpeed } from '../game/comparison'
import { stopping, toKmh, type Encounter } from '../game/drive'
import { checkedReview, inspect, lessons, type Review } from '../game/review'

function Lane({ event, t, alt }: { event: Encounter; t: number; alt: boolean }) {
  const run = stopping(event)
  const pos = run.at(t)
  const progress = pos.metres / event.visibility
  const done = t >= run.duration
  return (
    <div className={'lane ' + (alt ? 'alt' : '')}>
      <div className="between">
        <b>
          {alt ? 'What if' : 'Your run'} · {Math.round(toKmh(event.speed))} km/h
        </b>
        <span className={done ? (run.hit ? 'bad' : 'good') : ''}>
          {done
            ? run.hit
              ? 'Impact at ' + Math.round(toKmh(run.impact)) + ' km/h'
              : run.margin.toFixed(1) + ' m clear'
            : Math.round(toKmh(pos.speed)) + ' km/h'}
        </span>
      </div>
      <div className="track">
        <div className="path">
          <div className="trail" style={{ width: 100 * progress + '%' }} />
          <div className="miniCar" style={{ left: 100 * progress + '%' }} />
          <div className="miniTruck" />
        </div>
      </div>
    </div>
  )
}

export function Replay({
  event,
  again,
  exit,
  guest = false,
  call,
}: {
  event: Encounter
  again: () => void
  exit: () => void
  guest?: boolean
  call: Callout | null
}) {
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
  const original = stopping(event)
  const kmh = toKmh(event.speed)
  const [speed, setSpeed] = useState(() => comparisonSpeed(event, call))
  const [time, setTime] = useState(0)
  const [scrub, setScrub] = useState(false)
  const [id, setId] = useState(0)
  const missed = event.reaction === null
  const other = { ...event, speed: speed / 3.6 }
  useEffect(() => {
    if (scrub) return
    let frame = 0
    const start = performance.now()
    const advance = (now: number) => {
      const t = (now - start) / 1000
      setTime(t)
      if (t < 10) frame = requestAnimationFrame(advance)
      else setTime(Infinity)
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches && !id) setTime(Infinity)
    else frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [id, scrub])
  return (
    <div className="shade results">
      <section className="panel report" aria-label="Drive replay">
        <div className="between">
          <label>Braking replay</label>
          <button className="icon" aria-label="Main menu" onClick={exit}>
            <House size={18} />
          </button>
        </div>
        <h2>{original.hit ? 'Collision' : 'Stopped in time'}</h2>
        <p>
          {missed ? (
            'You never hit the brake. Both cars coast into the truck.'
          ) : (
            <>
              Your brake delay was <b>{event.reaction!.toFixed(2)} s</b>. At that speed you needed{' '}
              <b>{original.needed.toFixed(1)} m</b> to stop. You had <b>{event.visibility} m</b>.
            </>
          )}
        </p>
        {call && (
          <div className="radioLog">
            <span>First call · {call.text}</span>
            <b>
              {call.speed} → {Math.round(kmh)} km/h at sight
            </b>
          </div>
        )}
        <Lane event={event} alt={false} t={time} />
        <Lane event={other} alt={true} t={time} />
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
              setScrub(true)
              setTime(Infinity)
            }}
          />
          <button
            className="icon"
            onClick={() => {
              setScrub(false)
              setId((x) => x + 1)
            }}
            aria-label="Replay both"
          >
            <Play size={17} />
          </button>
        </div>
        <div className="caption">Same input · {event.visibility} m visibility · 5 m/s² braking</div>
        <div className="tip">
          <label>
            {coach.source === 'local'
              ? 'Debrief'
              : coach.source === 'lambda'
                ? 'AWS Lambda review'
                : 'Amazon Bedrock review'}
          </label>
          <p>{lessons[coach.lesson]}</p>
        </div>
        {guest ? (
          <p>Waiting for the driver to retry…</p>
        ) : (
          <button className="main full" onClick={again}>
            <RotateCcw size={17} />
            Drive again <ArrowRight className="end" size={18} />
          </button>
        )}
      </section>
    </div>
  )
}
