import { localCedar } from '../permissions.ts'
import {
  ApiGatewayManagementApiClient,
  DeleteConnectionCommand,
  GoneException,
  PostToConnectionCommand,
} from '@aws-sdk/client-apigatewaymanagementapi'
import type { FromServer } from '../../src/net/protocol.ts'
import { Relay, type Gateway } from '../relay/core.ts'
import { VerifiedPermissions } from './avp.ts'
import { DynamoStore } from './dynamo.ts'

type SocketEvent = {
  requestContext: { routeKey: string; connectionId: string; domainName: string; stage: string }
  headers?: Record<string, string | undefined>
  body?: string | null
}

const store = new DynamoStore(process.env.ROOMS_TABLE!)
const cedar =
  process.env.ROOM_AUTHORIZATION === 'cedar'
    ? {
        authorize: localCedar.authorize,
        engine: { name: localCedar.engine.name, where: 'AWS Lambda · ' + process.env.AWS_REGION },
      }
    : new VerifiedPermissions(
        process.env.POLICY_STORE_ID!,
        JSON.parse(process.env.POLICY_NAMES || '{}'),
      )
const origins = (process.env.ALLOWED_ORIGINS ?? '').split(',').filter(Boolean)
const gateways = new Map<string, Gateway>()

/** Push frames back through the WebSocket stage that delivered the request. */
function gatewayFor(domain: string, stage: string): Gateway {
  const endpoint = 'https://' + domain + '/' + stage
  let gateway = gateways.get(endpoint)
  if (!gateway) {
    const api = new ApiGatewayManagementApiClient({ endpoint, maxAttempts: 2 })
    const encoder = new TextEncoder()
    gateway = {
      async send(connection: string, event: FromServer) {
        try {
          await api.send(
            new PostToConnectionCommand({
              ConnectionId: connection,
              Data: encoder.encode(JSON.stringify(event)),
            }),
          )
        } catch (e) {
          // A peer that already left is not an error for the sender.
          if (!(e instanceof GoneException)) console.error('Post failed', e)
        }
      },
      async close(connection: string) {
        await api.send(new DeleteConnectionCommand({ ConnectionId: connection })).catch(() => {})
      },
    }
    gateways.set(endpoint, gateway)
  }
  return gateway
}

/** API Gateway WebSocket routes $connect, $disconnect and $default all land here. */
export async function handler(event: SocketEvent) {
  const { routeKey, connectionId, domainName, stage } = event.requestContext
  const relay = new Relay(store, gatewayFor(domainName, stage), cedar)
  if (routeKey === '$connect') {
    const origin = event.headers?.Origin ?? event.headers?.origin ?? ''
    if (origins.length && !origins.includes(origin)) return { statusCode: 403 }
    await relay.connect(connectionId)
  } else if (routeKey === '$disconnect') {
    await relay.disconnect(connectionId)
  } else {
    await relay.message(connectionId, event.body ?? '')
  }
  return { statusCode: 200 }
}
