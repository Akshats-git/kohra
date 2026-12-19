import { test } from 'node:test'
import assert from 'node:assert/strict'
import { challenge } from '../src/game/challenge'
import { stopping } from '../src/game/drive'

test('a close call can go either way and never duplicates the displayed speeds', () => {
  for (const visibility of [32, 36, 40, 45, 50])
    for (const reaction of [null, 0, 0.813, 1, 4, 5]) {
      const event = { speed: 50 / 3.6, visibility, reaction }
      const previous = { ...event, speed: 55 / 3.6 }
      const outcomes = new Set<boolean>()
      for (let i = 0; i < 120; i++) {
        const { kmh, test, assumed } = challenge(
          event,
          previous,
          { speed: 60, text: 'Slow down' },
          i,
        )
        assert.ok(Number.isInteger(kmh) && kmh >= 5 && kmh < 100)
        assert.ok(![50, 55, 60].includes(kmh))
        assert.equal(assumed, reaction === null || reaction > 4)
        assert.equal(test.reaction, assumed ? 1 : Number(reaction!.toFixed(2)))
        assert.equal(test.visibility, visibility)
        outcomes.add(stopping(test).hit)
      }
      assert.equal(outcomes.size, 2)
    }
})
