import {
  getCedarVersion,
  preparsePolicySet,
  statefulIsAuthorized,
} from '@cedar-policy/cedar-wasm/nodejs'
import type { Phase } from '../src/net/protocol.ts'

export const cedarVersion = getCedarVersion()
const policyId = 'kohra-room'
const parsed = preparsePolicySet(policyId, {
  staticPolicies: {
    'radio-check': `permit(principal, action == Action::"check", resource)
      when { principal == resource.guide && context.phase == "menu" };`,
    'driver-telemetry': `permit(principal, action == Action::"state", resource)
      when { principal == resource.driver };`,
    'early-warning': `permit(principal, action == Action::"warning", resource)
      when { principal == resource.guide && context.phase == "drive" && !context.seen };`,
    'post-drive-comparison': `permit(principal, action == Action::"compare", resource)
      when { principal == resource.guide && context.phase == "result" };`,
  },
})
if (parsed.type !== 'success') throw new Error('Invalid room policies')

type Members = { driver: string; guide?: string }
type Action = 'state' | 'warning' | 'compare' | 'check'
const player = (id: string) => ({ type: 'Player', id })

// Identities come from the socket that joined the room. Messages cannot assign a
// role or choose which room, phase or visibility Cedar evaluates.
export function authorize(
  code: string,
  members: Members,
  sender: string,
  action: Action,
  context: { phase: Phase; seen: boolean },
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
