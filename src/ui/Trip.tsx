import { loadCardFonts } from './cardFonts'
import { dailyRoute, type Standing } from '../game/daily'
import {
  challengeUrl,
  goal,
  verdict as challengeVerdict,
  type Challenge,
} from '../game/routeChallenge'
import { useEffect, useState } from 'react'
import { tripCard } from './tripCard'
import {
  ArrowLeftRight,
  Route,
  Shuffle,
  Share2,
  ArrowRight,
  Check,
  CircleParking,
  Flag,
  Download,
  Milestone,
  OctagonAlert,
  Radio,
  Trophy,
  X,
} from 'lucide-react'
import { stopping, toKmh, type Encounter } from '../game/drive'
import { pictograms } from '../game/marks'
import {
  gates,
  gateAt,
  points,
  routeCall,
  score,
  stops,
  toLock,
  type Lane,
  type SymbolName,
  type Trip,
  type TripView,
} from '../game/trip'
import type { Phase, Warning } from '../net/protocol'
import './trip.css'

export function DailyRoute({
  host,
  disabled,
}: {
  host: (code: string) => void
  disabled: boolean
}) {
  const [code, setCode] = useState(() => dailyRoute(Date.now()))
  useEffect(() => {
    const update = () => setCode(dailyRoute(Date.now()))
    const timer = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return (
    <button
      className="dailyRoute"
      onClick={() => host(code)}
      disabled={disabled}
      aria-label={'Host daily road trip ' + code}
    >
      <Route /> Daily road trip <b>{code}</b>
    </button>
  )
}

function Mark({ name }: { name: SymbolName }) {
  return (
    <svg
      aria-hidden="true"
      className="routeIcon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={pictograms[name]} />
    </svg>
  )
}

export function TripBrief() {
  return (
    <div className="brakeGuide tripBrief">
      <div>
        <Milestone />
        <div>
          <b>Choose a lane at both gates</b>
          <p>
            Listen for “Take” or “Avoid”. Tap a sign or use A / D. Each correct choice earns a
            point.
          </p>
        </div>
      </div>
      <div>
        <CircleParking />
        <div>
          <b>Stop before the obstacle</b>
          <p>
            Hold the brake to slow down. Tap it when the obstacle appears. A safe stop earns two
            points.
          </p>
        </div>
      </div>
    </div>
  )
}

function verdict(mark: number) {
  return mark === 1 ? 'Correct +1' : mark === -1 ? 'Wrong lane' : 'No choice'
}

export function LanePicker({
  trip,
  metres,
  select,
}: {
  trip: Trip
  metres: number
  select: (lane: Lane) => void
}) {
  const i = gateAt(metres)
  if (i < 0) return null
  const left = toLock(i, metres)
  const picked = trip.pick(i)
  const gate = trip.gates[i]
  if (left <= 0)
    return (
      <div className={'laneResult' + (trip.marks[i] === 1 ? ' win' : '')} role="status">
        {trip.marks[i] === 1 ? <Check /> : <X />}
        {verdict(trip.marks[i])} · {gate.signs[gate.take]}
      </div>
    )
  return (
    <div className="lanePicker">
      <div className="between">
        <span>Gate {i + 1} of 2</span>
        <span>{Math.ceil(left)} m to lock</span>
      </div>
      <div className="lockMeter">
        <span style={{ width: (left / toLock(i, i ? gates[i - 1] : 0)) * 100 + '%' }} />
      </div>
      <div className="lanePair">
        {gate.signs.map((name, index) => (
          <button
            key={name}
            aria-pressed={picked === index}
            aria-label={`${index === 0 ? 'Left' : 'Right'} · ${name}`}
            onClick={() => select(index as Lane)}
          >
            {picked === index ? (
              <Check className="selectedSign" />
            ) : (
              <kbd>{index === 0 ? 'A' : 'D'}</kbd>
            )}
            <Mark name={name} />
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}

export function TripClue({
  trip: t,
  metres,
  phase,
  seen,
  locked,
  send,
  sent,
}: {
  trip: TripView
  metres: number
  phase: Phase
  seen: boolean
  locked: boolean
  send: (w: Warning) => void
  sent: Warning | null
}) {
  const i = gateAt(metres)
  const call = routeCall(t)
  const closed = t.avoid
  const end = i < 0
  return (
    <div className={'clue' + (closed ? ' avoid' : '')}>
      <div className="between">
        <span>
          {stops[t.leg]} · {t.leg + 1}/3
        </span>
        <span>
          {phase === 'pause'
            ? 'Paused by driver'
            : end
              ? 'Final approach'
              : `Gate ${i + 1} · ${Math.max(0, toLock(i, metres))} m`}
        </span>
      </div>
      {t.clue && call ? (
        <>
          <div className="secretSign" aria-live="polite">
            <Mark name={t.clue} />
            <div>
              <span>Say out loud</span>
              <strong>{call}</strong>
            </div>
          </div>
          <button className="minor full" onClick={() => send(call)} disabled={locked}>
            {sent === call ? (
              <>
                <Check size={17} />
                Sent
              </>
            ) : (
              <>
                <Radio size={17} />
                Send to driver
              </>
            )}
          </button>
        </>
      ) : (
        <div className="passedSign">
          {end ? <OctagonAlert /> : t.marks[i] === 1 ? <Check /> : <X />}
          <strong>{end ? (seen ? 'Brake now' : 'Check the fog') : verdict(t.marks[i])}</strong>
          <span>
            {end
              ? seen
                ? 'The driver takes it from here'
                : 'Warn if the forecast says short'
              : i === 0
                ? 'Next sign coming up'
                : 'Watch the stopping distance'}
          </span>
        </div>
      )}
    </div>
  )
}

function award(t: TripView) {
  const total = score(t.history)
  const safe = t.history.filter((s) => s.clear).length
  if (total === 12) return 'Fog legends'
  if (safe === 3) return 'Smooth operators'
  if (total - safe * 2 === 6) return 'Human GPS'
  if (!safe) return 'Bumper club'
  return total >= 8 ? 'Highway heroes' : 'Scenic detour'
}

export function TripBoard({
  trip: t,
  event,
  exit,
  advance,
  code,
  linked,
  standing,
  friend,
}: {
  trip: TripView
  event: Encounter
  exit: () => void
  advance?: (repeat?: boolean) => void
  standing: Standing | null
  friend?: Challenge | null
  code: string
  linked: boolean
}) {
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [manualLink, setManualLink] = useState('')
  const last = t.leg === stops.length - 1
  const run = stopping(event)
  const total = score(t.history)
  const stamp = t.history[t.leg]
  const roomBest =
    t.best > 0 ? (total > t.best ? 'New room record!' : 'Room best · ' + t.best + '/12') : null
  const matched = friend && friend.route === t.route ? friend : null
  async function share() {
    if (!t.route) return
    const url = challengeUrl(location.href, { route: t.route, target: total })
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Kohra · ' + t.route,
          text: goal(total) + ' on our road to Delhi. Bring a friend and a phone.',
          url,
        })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setManualLink(url)
    }
  }
  return (
    <div className="shade tripShade">
      <section className="panel ticket" aria-label="Road trip score">
        <div className="between">
          <label>
            <Flag size={17} />{' '}
            {last ? 'Road trip complete' : `Leg ${t.leg + 1} of 3 · ${stops[t.leg]}`}
          </label>
          <span className="ticketCode">{last && 'Route · ' + t.route}</span>
        </div>
        <div className="between tripTitle">
          <h2>
            {last
              ? award(t)
              : points(stamp) === 4
                ? 'Perfect leg'
                : run.hit
                  ? 'Bumpy ride'
                  : 'Safe stop'}
          </h2>
          <strong>
            {total}
            <small>/12</small>
          </strong>
        </div>
        <div className={'tripStop' + (run.hit ? ' impact' : '')}>
          <span>
            {stamp.hazard} · {Math.round(toKmh(event.speed))} km/h
          </span>
          <b>
            {run.hit
              ? `Hit at ${Math.round(toKmh(run.impact))} km/h`
              : `${run.margin.toFixed(1)} m clear`}
          </b>
        </div>
        <div className="tripTable">
          <div>
            <span>Leg</span>
            <span>Gate 1</span>
            <span>Gate 2</span>
            <span>Stop</span>
            <span>Pts</span>
          </div>
          {t.history.map((record, i) => (
            <div key={stops[i]} className="stamped">
              <b>{stops[i]}</b>
              {[0, 1].map((n) => (
                <span key={n}>
                  {record.marks[n] === 1 ? (
                    <Check aria-label="Correct" />
                  ) : record.marks[n] === -1 ? (
                    <X aria-label="Wrong" />
                  ) : (
                    'Skip'
                  )}
                </span>
              ))}
              <span>{record.clear ? '+2' : 'Hit'}</span>
              <b>{points(record)}</b>
            </div>
          ))}
        </div>
        {last && standing?.route && standing.route === t.route && (
          <div className="routePlace" role="status">
            <Trophy size={19} />
            <div>
              <strong>
                {standing.total === 1
                  ? 'First finish today'
                  : (standing.tied > 1 ? 'Tied for ' : '') +
                    '#' +
                    standing.rank +
                    ' of ' +
                    standing.total +
                    ' trips'}
              </strong>
              <span>Best {standing.best}/12 · Resets at midnight IST</span>
            </div>
          </div>
        )}
        {!linked && advance ? (
          <p role="alert">
            {code
              ? 'Reconnect the phone using room ' + code + '.'
              : 'Connection lost. Open a new room from the main menu.'}
          </p>
        ) : !last ? (
          <div className="swap">
            <ArrowLeftRight size={21} />
            <b>Swap seats and pass the phone.</b>
          </div>
        ) : (
          (matched || roomBest) && (
            <div className="swap">
              <b>{matched ? challengeVerdict(matched.target, total) : roomBest}</b>
            </div>
          )
        )}
        {advance ? (
          <div className="tripNext">
            <button className="main full" disabled={!linked} onClick={() => advance(last)}>
              {last ? 'Replay ' + t.route : `Drive to ${stops[t.leg + 1]}`} <ArrowRight size={18} />
            </button>
            {last && (
              <button
                className="minor"
                disabled={!linked}
                onClick={() => advance(false)}
                aria-label="Shuffle route"
              >
                <Shuffle size={18} />
              </button>
            )}
          </div>
        ) : (
          <div className="caption" role="status">
            Waiting for the driver
          </div>
        )}
        <div className="ticketActions">
          {last && t.route && (
            <button className="textbutton" onClick={share} aria-label="Share route challenge">
              {copied ? <Check size={16} /> : <Share2 size={16} />}
              {copied ? 'Link copied' : 'Challenge'}
            </button>
          )}
          {last && (
            <button
              className="textbutton"
              onClick={async () => {
                await loadCardFonts()
                const url = tripCard(t, award(t))
                setFailed(!url)
                if (!url) return
                const link = document.createElement('a')
                link.href = url
                link.download = 'kohra-' + t.route + '.png'
                link.click()
              }}
            >
              <Download size={16} /> Save postcard
            </button>
          )}
          <button className="textbutton" onClick={exit}>
            {advance ? 'Main menu' : 'Leave room'}
          </button>
        </div>
        {manualLink && (
          <input
            className="challengeLink"
            aria-label="Copy challenge link"
            readOnly
            value={manualLink}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
        {failed && <div role="alert">Image export unavailable.</div>}
      </section>
    </div>
  )
}
