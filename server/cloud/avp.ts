import { IsAuthorizedCommand, VerifiedPermissionsClient } from '@aws-sdk/client-verifiedpermissions'
import type { Action, AuthContext, Members } from '../policies.ts'
import type { Authorizer } from '../relay/core.ts'

const player = (id: string) => ({ entityType: 'Player', entityId: id })

/**
 * Amazon Verified Permissions holds the room's Cedar policies (see template.yaml).
 * Lambda sends only server-derived facts: the socket's player identity, the
 * room's seats and the last state the driver published.
 */
export class VerifiedPermissions implements Authorizer {
  engine: Authorizer['engine']
  constructor(
    private store: string,
    /** Policy IDs from CloudFormation, mapped to the names used in server/policies.ts. */
    private names: Record<string, string>,
    region = process.env.AWS_REGION ?? 'ap-south-1',
    private client = new VerifiedPermissionsClient({ maxAttempts: 2 }),
  ) {
    this.engine = { name: 'Amazon Verified Permissions', where: 'AWS Lambda · ' + region }
  }
  async authorize(
    code: string,
    members: Members,
    sender: string,
    action: Action,
    context: AuthContext,
  ) {
    const room = { entityType: 'Room', entityId: code }
    try {
      const answer = await this.client.send(
        new IsAuthorizedCommand({
          policyStoreId: this.store,
          principal: player(sender),
          action: { actionType: 'Action', actionId: action },
          resource: room,
          context: {
            contextMap: { phase: { string: context.phase }, seen: { boolean: context.seen } },
          },
          entities: {
            entityList: [
              {
                identifier: room,
                attributes: {
                  driver: { entityIdentifier: player(members.driver) },
                  guide: {
                    entityIdentifier: members.guide
                      ? player(members.guide)
                      : { entityType: 'Vacancy', entityId: 'empty' },
                  },
                },
              },
            ],
          },
        }),
        { abortSignal: AbortSignal.timeout(2500) },
      )
      if (answer.decision === 'ALLOW' && !answer.errors?.length) {
        const id = answer.determiningPolicies?.[0]?.policyId ?? ''
        return this.names[id] ?? id
      }
    } catch (e) {
      // An unavailable policy store must never grant control.
      console.error('Verified Permissions unavailable', e)
    }
    return null
  }
}
