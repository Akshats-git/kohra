import { useEffect, useRef, useState } from 'react'
import { Check, CircleHelp, Flag, OctagonAlert, RotateCcw, X } from 'lucide-react'
import { challenge } from '../game/challenge'
import { stopping, toKmh, type Encounter } from '../game/drive'
import type { Callout, Guess } from '../net/protocol'
import type { Room } from '../net/useRoom'
import './prediction.css'

// Scale the front bumper's travel to the available road. Keep the rear of
// the truck fixed. The scene and the verdict use the same stopping curve.
function Strip({ event, fraction }: { event: Encounter; fraction: number }) {
  const run = stopping(event)
  const time = run.duration * fraction
  const frame = run.at(time)
  const x = 74 + (382 * frame.metres) / event.visibility
  const brakeX = 74 + (382 * event.speed * event.reaction!) / event.visibility
  const braking = time >= event.reaction!
  return (
    <div className="strip" aria-hidden="true">
      <svg viewBox="0 0 552 152">
        <defs>
          <linearGradient id="dusk" x2="0" y2="1">
            <stop stopColor="#193047" />
            <stop offset="1" stopColor="#7b9aa4" />
          </linearGradient>
          <linearGradient id="beam">
            <stop stopColor="#ffedb4" stopOpacity=".8" />
            <stop offset="1" stopColor="#ffe0ab" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="glow">
            <stop stopColor="#ffc17a" stopOpacity=".75" />
            <stop offset="1" stopColor="#ffc17a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="552" height="152" fill="url(#dusk)" />
        <path
          fill="#273e4a"
          opacity=".45"
          d="M0 40Q12 12 31 27Q48 -1 67 36Q94 12 115 43Q143 26 166 51Q181 20 199 45Q223 8 250 42Q277 22 298 46Q320 14 343 37Q381 8 405 42Q432 14 456 47Q490 8 511 32Q539 9 552 33V79H0Z"
        />
        {[36, 201, 366, 531].map((m) => (
          <g key={m} transform={'translate(' + m + ' 0)'}>
            <path d="M0 76V19Q0 9 16 12" stroke="#142936" strokeWidth="3" fill="none" />
            <circle cx="16" cy="14" r="41" fill="url(#glow)" />
            <path d="M13 14H21L49 89H-15Z" fill="#ffce86" opacity=".12" />
            <rect x="11" y="11" width="12" height="4" rx="2" fill="#ffdfa1" />
          </g>
        ))}
        <path d="M0 67H552" stroke="#344853" strokeWidth="9" strokeDasharray="4 22" />
        <path d="M0 63H552" stroke="#2a4456" strokeWidth="3" />
        <rect y="71" width="552" height="81" fill="#142735" />
        <path d="M0 80H552" stroke="#b2cbd2" strokeDasharray="26 20" strokeWidth="2" opacity=".5" />
        <path d="M0 116H552" stroke="#7596a7" strokeWidth="2" />
        <path d="M74 134H456" stroke="#466373" strokeWidth="4" />
        <path d={'M74 134H' + x} stroke="#c3dbea" strokeWidth="5" />
        {braking && (
          <path
            d={'M' + brakeX + ' 134H' + x + 'M' + brakeX + ' 127v14'}
            stroke="#ffc051"
            strokeWidth="5"
          />
        )}
        <path d="M74 120V143M456 111V143" stroke="#b0ced8" strokeWidth="2" />
        <g transform={'translate(' + x + ' 0)'}>
          <path d="M-3 96L83 85V114L-3 101Z" fill="url(#beam)" />
          <path fill="#ffc051" d="M-61 104V91L-54 89L-45 79H-25L-15 89L-3 92Q0 93 0 104Z" />
          <path fill="#263d4d" d="M-50 89L-44 82H-37V89ZM-34 82H-26L-19 89H-34Z" />
          <rect x="-7" y="95" width="7" height="4" rx="1" fill="#fff0c8" />
          <rect x="-61" y="93" width="6" height="6" fill="#ff572d" />
          {braking && <circle cx="-60" cy="96" r="15" fill="url(#glow)" />}
          <circle cx="-49" cy="104" r="7" fill="#06111b" stroke="#7b909b" strokeWidth="2" />
          <circle cx="-13" cy="104" r="7" fill="#06111b" stroke="#7b909b" strokeWidth="2" />
        </g>
        <g transform="translate(456 0)">
          <path d="M0 104V56H64V104Z" fill="#805341" />
          <path d="M3 58H62V93H3Z" fill="#a97354" />
          <path
            d="M10 60V91M21 60V91M32 60V91M43 60V91M54 60V91"
            stroke="#835240"
            strokeWidth="3"
          />
          <path d="M66 70H79L90 88V103H66Z" fill="#d3d8cd" />
          <path d="M69 74H78L85 87H69Z" fill="#243641" />
          <path d="M0 95H64" stroke="#ffb051" strokeWidth="3" />
          <rect x="0" y="97" width="5" height="6" fill="#ff5c45" />
          {[12, 30, 76].map((m) => (
            <circle key={m} cx={m} cy="103" r="8" fill="#06111b" stroke="#80929a" strokeWidth="2" />
          ))}
        </g>
      </svg>
    </div>
  )
}

const picks = { stop: 'Stop', hit: 'Hit' }

export function Prediction({
  event,
  previous,
  call,
  variant,
  room,
  solo,
  setSolo,
}: {
  event: Encounter
  previous: Encounter | null
  call: Callout | null
  variant: number
  room: Room
  solo: Guess | null
  setSolo: (pick: Guess) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { kmh, test, assumed } = challenge(event, previous, call, variant)
  const run = stopping(test)
  const answer = run.hit ? 'hit' : 'stop'
  const { mine, other } = room.role ? room.predictions : { mine: solo, other: null }
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [fraction, setFraction] = useState(0)
  const [replay, setReplay] = useState(0)
  const peer = room.role === 'guide' ? 'Driver' : 'Navigator'
  const joined = room.role === 'guide' || room.ready
  function choose(pick: Guess) {
    if (!room.role) return setSolo(pick)
    const sent = room.predict(pick)
    setPending(sent)
    setFailed(!sent)
  }
  useEffect(() => {
    if (!pending || mine) return
    const id = window.setTimeout(() => {
      setPending(false)
      setFailed(true)
    }, 4500)
    return () => window.clearTimeout(id)
  }, [pending, mine])
  useEffect(() => {
    if (!mine) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFraction(1)
      return
    }
    let frame = 0
    const start = performance.now()
    const draw = (now: number) => {
      const next = Math.min(1, Math.max(0, now - start) / 2100)
      setFraction(next)
      if (next < 1) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [mine, replay])
  const done = !!mine && fraction === 1
  const label = mine ? 'Your prediction' : other ? 'Your turn' : 'Stop or hit?'
  return (
    <>
      <button
        className={'predictOpen' + (other && !mine ? ' invited' : '')}
        onClick={() => dialog.current?.showModal()}
      >
        <CircleHelp size={17} />
        {label}
      </button>
      <dialog className="panel prediction" ref={dialog} aria-label="Stop or hit?">
        <div className="between">
          <label>{joined ? 'Two-player prediction' : 'Prediction'} · One pick</label>
          <button
            className="icon"
            aria-label="Close prediction"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <h2>{done ? (run.hit ? 'Impact' : 'Stopped in time') : 'Stop or hit?'}</h2>
        <p>
          {assumed
            ? 'This scenario uses a hypothetical one-second delay.'
            : 'Same fog and brake delay as your drive, with a new entry speed.'}
        </p>
        <div className="guessNumbers">
          <span>
            Entry speed<b>{kmh} km/h</b>
          </span>
          <span>
            Truck ahead<b>{test.visibility} m</b>
          </span>
          <span>
            Brake delay<b>{test.reaction.toFixed(2)} s</b>
          </span>
        </div>
        <Strip event={test} fraction={mine ? fraction : 0} />
        <div className="guessDetails" role="status">
          {done ? (
            <>
              <strong className={run.hit ? 'bad' : 'good'}>
                {run.hit
                  ? 'Impact at ' + Math.round(toKmh(run.impact)) + ' km/h'
                  : run.margin.toFixed(1) + ' m clear'}
              </strong>
              <p>
                {(test.speed * test.reaction).toFixed(1)} m before braking +{' '}
                {(run.needed - test.speed * test.reaction).toFixed(1)} m to brake. A full stop needs{' '}
                <b>{run.needed.toFixed(1)} m</b>.
              </p>
            </>
          ) : mine ? (
            <p>Testing your prediction…</p>
          ) : (
            <p>
              {failed
                ? 'No confirmation. Tap again to retry.'
                : pending
                  ? 'Locking your prediction…'
                  : other
                    ? peer + ' has chosen. Make your pick to reveal both.'
                    : joined
                      ? 'Your friend sees your choice once you both pick.'
                      : 'Will the car stop before it reaches the truck?'}
            </p>
          )}
        </div>
        {mine ? (
          <div className="lockedPicks">
            <span>
              Your pick{' '}
              <b>
                {picks[mine]}
                {done && (mine === answer ? <Check size={17} /> : <X size={17} />)}
              </b>
            </span>
            {(joined || other) && (
              <span>
                {peer}
                <b>
                  {other && other !== 'locked' ? (
                    <>
                      {picks[other]}
                      {done && (other === answer ? <Check size={17} /> : <X size={17} />)}
                    </>
                  ) : (
                    'Waiting'
                  )}
                </b>
              </span>
            )}
            <button
              className="icon"
              aria-label="Replay prediction"
              disabled={!done}
              onClick={() => {
                setFraction(0)
                setReplay(replay + 1)
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        ) : (
          <div className="pickButtons">
            <button className="minor" disabled={pending} onClick={() => choose('stop')}>
              <Flag size={18} />
              Stop
            </button>
            <button className="minor" disabled={pending} onClick={() => choose('hit')}>
              <OctagonAlert size={18} />
              Hit
            </button>
          </div>
        )}
      </dialog>
    </>
  )
}
