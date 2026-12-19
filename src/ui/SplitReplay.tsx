import { useEffect, useLayoutEffect, type RefObject, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { replayView, type SplitFrame } from '../game/comparison'
import type { Encounter } from '../game/drive'

export type Pair = RefObject<SplitFrame | null>

export function SplitReplay({
  pair,
  event,
  other,
  time,
  hypothesis,
  close,
  children,
}: {
  pair: Pair
  event: Encounter
  other: Encounter
  time: number
  hypothesis: boolean
  close: () => void
  children: ReactNode
}) {
  const frame: SplitFrame = { time, views: [replayView(event, time), replayView(other, time)] }
  useLayoutEffect(() => {
    pair.current = frame
    return () => {
      pair.current = null
    }
  }, [pair, frame])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.code === 'Escape') close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [close])
  return (
    <div className="film" role="region" aria-label="3D braking replay">
      <div className="filmTop">
        <button className="icon" aria-label="Back to debrief" onClick={close}>
          <ArrowLeft size={20} />
        </button>
        <span>
          {event.visibility} m fog ·{' '}
          {hypothesis
            ? 'Second car brakes after 1 s'
            : event.reaction === null
              ? 'No brake input'
              : 'Same ' + event.reaction.toFixed(2) + ' s delay'}
        </span>
      </div>
      {frame.views.map((v, i) => (
        <div key={i} className={'filmView' + (i ? ' other' : '') + (v.hit ? ' collision' : '')}>
          <div className="filmTitle">
            {i ? 'What if' : 'Your run'} · {v.entry} km/h
          </div>
          <div className="filmData">
            <span>{v.status}</span>
            {v.done ? (
              <b>{v.hit ? v.speed + ' km/h' : v.gap.toFixed(1) + ' m clear'}</b>
            ) : (
              <b>
                {v.speed} km/h <small>· {v.gap.toFixed(1)} m left</small>
              </b>
            )}
          </div>
        </div>
      ))}
      {children}
    </div>
  )
}
