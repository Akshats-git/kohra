import { isRoute } from './trip.ts'

export type Challenge = { route: string; target: number }

// A challenge is a goal, never a score submission. Only completed games count.
export function readChallenge(search: string): Challenge | null {
  const params = new URLSearchParams(search)
  const route = params.get('route')?.toUpperCase()
  const target = params.get('target')
  if (
    params.has('room') ||
    !route ||
    !isRoute(route) ||
    !target ||
    !/^(?:[0-9]|1[0-2])$/.test(target)
  )
    return null
  return { route, target: Number(target) }
}

export function challengeUrl(href: string, { route, target }: Challenge) {
  const url = new URL(href)
  url.search = new URLSearchParams({ route, target: String(target) }).toString()
  url.hash = ''
  return url.href
}

export const goal = (target: number) => (target === 12 ? 'Match ' : 'Beat ') + target + '/12'
export function verdict(target: number, total: number) {
  if (target === total) return 'Matched the target · ' + target + '/12'
  if (total > target) return 'Beat the target · ' + target + '/12'
  const left = target - total
  return left + (left === 1 ? ' point' : ' points') + ' to match ' + target + '/12'
}
