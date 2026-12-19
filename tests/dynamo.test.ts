import { CoachQuota } from '../server/cloud/coachQuota'
import test from 'node:test'
import assert from 'node:assert/strict'
import { CreateTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoStore } from '../server/cloud/dynamo'
import { scenarios } from './relay-scenarios'

// Run the relay scenarios against DynamoDB Local, the store the AWS Lambda uses:
//   docker run --rm -p 127.0.0.1:8765:8000 amazon/dynamodb-local -jar DynamoDBLocal.jar -inMemory
//   KOHRA_DYNAMO_ENDPOINT=http://127.0.0.1:8765 npm test
const endpoint = process.env.KOHRA_DYNAMO_ENDPOINT
if (!endpoint) {
  test('dynamodb scenarios', { skip: 'Set KOHRA_DYNAMO_ENDPOINT to run against DynamoDB Local' })
} else {
  const client = new DynamoDBClient({
    endpoint,
    region: 'ap-south-1',
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  })
  const table = 'kohra-test-' + Date.now()
  test.before(async () => {
    await client.send(
      new CreateTableCommand({
        TableName: table,
        BillingMode: 'PAY_PER_REQUEST',
        AttributeDefinitions: [{ AttributeName: 'pk', AttributeType: 'S' }],
        KeySchema: [{ AttributeName: 'pk', KeyType: 'HASH' }],
      }),
    )
  })
  scenarios('dynamodb', () => new DynamoStore(table, client))
  test('dynamodb: concurrent reviewers share one daily model quota across instances', async () => {
    const now = Date.parse('2026-12-19T23:59:59+05:30')
    const requests = await Promise.all(
      Array.from({ length: 15 }, () => new CoachQuota(table, 3, client).take(now)),
    )
    assert.equal(requests.filter(Boolean).length, 3)
    const next = new CoachQuota(table, 3, client)
    assert.equal(await next.take(now), false)
    assert.equal(await next.take(now + 1000), true)
    assert.equal(await new CoachQuota(table, 0, client).take(now + 1000), false)
  })
  test('dynamodb: the decision log stays short and one practice call is allowed', async () => {
    const store = new DynamoStore(table, client)
    const code = String(100000 + Math.floor(Math.random() * 899999))
    assert.equal(await store.createRoom({ code, driver: 'c1', driverPlayer: 'p1' }), true)
    assert.equal(await store.createRoom({ code, driver: 'c2', driverPlayer: 'p2' }), false)
    let latest: unknown[] = []
    for (let i = 0; i < 40; i++)
      latest = await store.record(code, {
        action: 'warning',
        seat: 'guide',
        phase: 'drive',
        policy: 'early-warning',
        allowed: true,
        ms: i,
      })
    assert.equal(latest.length, 8)
    assert.ok(((await store.room(code))?.decisions?.length ?? 99) <= 16)
    await store.saveConnection({ id: 'c9', player: 'p9' })
    assert.equal(await store.claim('c9', 'check', 1, -Infinity), true)
    assert.equal(await store.claim('c9', 'check', 2, -Infinity), false)
    assert.equal(await store.claim('missing', 'call', 1, 0), false)
  })
}
