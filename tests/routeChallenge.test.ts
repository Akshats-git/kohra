import test from 'node:test'
import assert from 'node:assert/strict'
import { challengeUrl, goal, readChallenge, verdict } from '../src/game/routeChallenge'

test('a challenge shares only the route and a target, even when a navigator opens it', () => {
  const url = challengeUrl('https://game.example/?room=123456&test=1#old', {
    route: 'DL44',
    target: 12,
  })
  assert.equal(url, 'https://game.example/?route=DL44&target=12')
  assert.deepEqual(readChallenge(new URL(url).search), { route: 'DL44', target: 12 })
  assert.deepEqual(readChallenge('?route=ja07&target=0'), { route: 'JA07', target: 0 })
  for (const bad of [
    '?route=DL44&target=15',
    '?route=DL44&target=1.5',
    '?route=DL44',
    '?route=DL4&target=3',
    '?route=DL44&target=1&room=123456',
  ])
    assert.equal(readChallenge(bad), null)
})

test('a perfect score can be matched and a lower target can be beaten', () => {
  assert.equal(goal(12), 'Match 12/12')
  assert.equal(goal(11), 'Beat 11/12')
  assert.match(verdict(12, 12), /Matched/)
  assert.match(verdict(11, 12), /Beat/)
  assert.equal(verdict(11, 10), '1 point to match 11/12')
})
