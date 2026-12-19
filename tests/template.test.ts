import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { policies } from '../server/policies'

const template = readFileSync(new URL('../template.yaml', import.meta.url), 'utf8')
const squash = (s: string) => s.replace(/\s+/g, ' ').trim()

test('Verified Permissions stores exactly the Cedar policies the local relay enforces', () => {
  const stored = new Map<string, string>()
  const block = /Description: ([a-z-]+)\n(\s+)Statement: \|-\n((?:\2 {2}.*\n)+)/g
  for (const [, name, , body] of template.matchAll(block)) stored.set(name, squash(body))
  assert.deepEqual([...stored.keys()].sort(), Object.keys(policies).sort())
  for (const [name, statement] of Object.entries(policies))
    assert.equal(stored.get(name), squash(statement), name)
  // Each policy ID is mapped back to its name for the room's decision log.
  for (const name of Object.keys(policies)) assert.match(template, new RegExp(`":"${name}"`))
})

test('the CloudWatch dashboard body is valid JSON once substituted', () => {
  const body = /DashboardBody: !Sub \|\n((?: {8}.*\n)+)/.exec(template)?.[1]
  assert.ok(body)
  const dashboard = JSON.parse(body.replace(/\$\{[^}]+\}/g, 'x'))
  assert.ok(dashboard.widgets.length >= 5)
})
