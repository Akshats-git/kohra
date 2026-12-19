import test from 'node:test'
import assert from 'node:assert/strict'
import type { VerifiedPermissionsClient } from '@aws-sdk/client-verifiedpermissions'
import { VerifiedPermissions } from '../server/cloud/avp'

function fake(answer: () => object) {
  const sent: Record<string, unknown>[] = []
  const client = {
    async send(command: { input: Record<string, unknown> }) {
      sent.push(command.input)
      return answer()
    },
  } as unknown as VerifiedPermissionsClient
  return { sent, client }
}

test('Verified Permissions receives only server-derived seats and phase', async () => {
  const { sent, client } = fake(() => ({
    decision: 'ALLOW',
    determiningPolicies: [{ policyId: 'P1' }],
    errors: [],
  }))
  const avp = new VerifiedPermissions('store', { P1: 'early-warning' }, 'ap-south-1', client)
  assert.equal(avp.engine.name, 'Amazon Verified Permissions')
  const policy = await avp.authorize('123456', { driver: 'd' }, 'g', 'warning', {
    phase: 'drive',
    seen: false,
  })
  assert.equal(policy, 'early-warning')
  assert.deepEqual(sent[0], {
    policyStoreId: 'store',
    principal: { entityType: 'Player', entityId: 'g' },
    action: { actionType: 'Action', actionId: 'warning' },
    resource: { entityType: 'Room', entityId: '123456' },
    context: { contextMap: { phase: { string: 'drive' }, seen: { boolean: false } } },
    entities: {
      entityList: [
        {
          identifier: { entityType: 'Room', entityId: '123456' },
          attributes: {
            driver: { entityIdentifier: { entityType: 'Player', entityId: 'd' } },
            guide: { entityIdentifier: { entityType: 'Vacancy', entityId: 'empty' } },
          },
        },
      ],
    },
  })
})

test('a denial, an evaluation error or an outage never grants control', async () => {
  const quiet = console.error
  console.error = () => {}
  try {
    for (const answer of [
      () => ({ decision: 'DENY', determiningPolicies: [] }),
      () => ({ decision: 'ALLOW', determiningPolicies: [{ policyId: 'P1' }], errors: [{}] }),
      () => {
        throw new Error('ThrottlingException')
      },
    ]) {
      const avp = new VerifiedPermissions('store', {}, 'ap-south-1', fake(answer).client)
      const seats = { driver: 'd', guide: 'g' }
      assert.equal(
        await avp.authorize('1', seats, 'd', 'state', { phase: 'drive', seen: false }),
        null,
      )
    }
  } finally {
    console.error = quiet
  }
})
