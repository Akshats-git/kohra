import {
  getCedarVersion,
  preparsePolicySet,
  statefulIsAuthorized,
} from '@cedar-policy/cedar-wasm/nodejs'
import { policies, type Action, type AuthContext, type Members } from './policies.ts'

export const cedarVersion = getCedarVersion()
const policyId = 'kohra-room'
const parsed = preparsePolicySet(policyId, { staticPolicies: { ...policies } })
if (parsed.type !== 'success') throw new Error('Invalid room policies')

const player = (id: string) => ({ type: 'Player', id })

// Identities come from the socket that joined the room. Messages cannot assign a
// role or choose which room, phase or visibility Cedar evaluates.
export function authorize(
  code: string,
  members: Members,
  sender: string,
  action: Action,
  context: AuthContext,
) {
  const resource = { type: 'Room', id: code }
  try {
    const answer = statefulIsAuthorized({
      preparsedPolicySetId: policyId,
      principal: player(sender),
      action: { type: 'Action', id: action },
      resource,
      context: { phase: context.phase, seen: context.seen },
      entities: [
        {
          uid: resource,
          attrs: {
            driver: { __entity: player(members.driver) },
            guide: {
              __entity: members.guide ? player(members.guide) : { type: 'Vacancy', id: 'empty' },
            },
          },
          parents: [],
        },
      ],
    })
    if (
      answer.type === 'success' &&
      answer.response.decision === 'allow' &&
      !answer.response.diagnostics.errors.length
    )
      return answer.response.diagnostics.reason[0]
  } catch {
    // A policy engine failure must not grant control.
  }
  return null
}

export const localCedar = {
  engine: { name: 'Cedar ' + cedarVersion, where: 'Local relay · AWS open source' },
  authorize: async (...args: Parameters<typeof authorize>) => authorize(...args),
}
