import {
  ConditionalCheckFailedException,
  DynamoDBClient,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb'
import { delhiDay } from '../../src/game/daily.ts'

// Share a single quota across every warm Lambda. Reserve before asking the
// model and fall back to the computed lesson if the counter is unavailable.
export class CoachQuota {
  constructor(
    private table: string,
    private maximum: number,
    private client = new DynamoDBClient({ maxAttempts: 1 }),
  ) {}
  async take(now = Date.now()) {
    if (!this.table || !Number.isSafeInteger(this.maximum) || this.maximum <= 0) return false
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.table,
          Key: { pk: { S: 'coach#' + delhiDay(now) } },
          UpdateExpression: 'SET expires = :ttl ADD #used :one',
          ConditionExpression: 'attribute_not_exists(#used) OR #used < :limit',
          ExpressionAttributeNames: { '#used': 'calls' },
          ExpressionAttributeValues: {
            ':ttl': { N: String(Math.floor(now / 1000) + 48 * 3600) },
            ':limit': { N: String(this.maximum) },
            ':one': { N: '1' },
          },
        }),
        { abortSignal: AbortSignal.timeout(800) },
      )
      return true
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException))
        console.warn('Coach quota unavailable')
      return false
    }
  }
}
