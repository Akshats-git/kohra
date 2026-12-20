import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, CircleHelp, Radio, Users, UserRound } from 'lucide-react'
import { goal, type Challenge } from '../game/routeChallenge'
import { DailyRoute } from './Trip'
import wordmark from './kohra.svg'
import './menu.css'

type Props = {
  hidden: boolean
  ready: boolean
  friend: Challenge | null
  volume: ReactNode
  host: (route?: string) => void
  join: () => void
  solo: () => void
  help: () => void
  about: () => void
}

const phone = matchMedia('(max-width: 540px) and (orientation: portrait)')

export function Menu({ hidden, ready, friend, volume, host, join, solo, help, about }: Props) {
  const [portrait, setPortrait] = useState(phone.matches)
  const choices = useRef<HTMLElement>(null)
  const lastFocus = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    const update = () => setPortrait(phone.matches)
    phone.addEventListener('change', update)
    return () => phone.removeEventListener('change', update)
  }, [])
  useLayoutEffect(() => {
    if (!hidden) lastFocus.current?.focus({ preventScroll: true })
  }, [hidden])
  useEffect(() => {
    if (hidden) return
    function navigate(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowDown', 'ArrowUp'].includes(e.key)) return
      const items = choices.current?.querySelectorAll<HTMLButtonElement>('button:enabled')
      if (!items?.length) return
      e.preventDefault()
      const index = Array.from(items).findIndex((item) => item === document.activeElement)
      const step = e.key === 'ArrowDown' ? 1 : -1
      const next =
        index < 0 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length
      items[next].focus()
    }
    window.addEventListener('keydown', navigate)
    return () => window.removeEventListener('keydown', navigate)
  }, [hidden])

  const start = (
    <button key="host" disabled={!ready} onClick={() => host(friend?.route)}>
      <Users /> {friend ? 'Host ' + friend.route : 'Host a drive'}
      <ArrowRight />
    </button>
  )
  const connect = (
    <button key="join" onClick={join}>
      <Radio /> Join room <ArrowRight />
    </button>
  )
  return (
    <div
      className="menu"
      hidden={hidden}
      onFocusCapture={(e) => {
        if (e.target instanceof HTMLButtonElement) lastFocus.current = e.target
      }}
    >
      <header className="actions">
        <button className="help" onClick={help}>
          <CircleHelp size={18} /> How to play
        </button>
        {volume}
      </header>
      <div className="hero">
        <h1>
          <img src={wordmark} width={440} height={137} alt="Kohra" />
        </h1>
        <p>{friend ? goal(friend.target) + ' on this route' : 'One drives. One guides.'}</p>
        <nav className="choices" aria-label="Play" ref={choices}>
          {portrait && !friend ? [connect, start] : [start, connect]}
          <button disabled={!ready} onClick={solo}>
            <UserRound /> Drive solo <ArrowRight />
          </button>
          {!friend && <DailyRoute disabled={!ready} host={host} />}
        </nav>
      </div>
      <button className="awsLink" onClick={about}>
        Built on AWS <ArrowUpRight size={15} />
      </button>
    </div>
  )
}
