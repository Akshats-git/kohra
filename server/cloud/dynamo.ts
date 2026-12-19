import type { LegReceipt } from '../relay/standings.ts'
import { DynamoDBClient, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import type { RoomDecision, Snapshot, Guess } from '../../src/net/protocol.ts'
import {
  keepDecisions,
  type Connection,
  type RoomRecord,
  type RoomStore,
  type Seat,
} from '../relay/core.ts'

/** Rooms and connections expire on their own a few hours after the last write. */
const lifetime = 4 * 3600
const failed = (e: unknown) => e instanceof ConditionalCheckFailedException

/**
 * The relay uses `c#<connectionId>` for a socket and its seat, `r#<code>` for a room,
 * and `day#<day>#<route>` for standings. Concurrency rules (one
 * navigator per room, newer state only, one practice call) use conditional writes.
 */
export class DynamoStore implements RoomStore {
  private db: DynamoDBDocumentClient
  constructor(
    private table: string,
    client = new DynamoDBClient({ maxAttempts: 2 }),
  ) {
    this.db = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    })
  }
  private expires() {
    return Math.floor(Date.now() / 1000) + lifetime
  }
  private async conditional(run: () => Promise<unknown>) {
    try {
      await run()
      return true
    } catch (e) {
      if (failed(e)) return false
      throw e
    }
  }
  async connection(id: string) {
    const { Item } = await this.db.send(
      new GetCommand({ TableName: this.table, Key: { pk: 'c#' + id }, ConsistentRead: true }),
    )
    if (!Item) return undefined
    const { player, code, seat } = Item
    return { id, player, code, seat } as Connection
  }
  async saveConnection({ id, player, code, seat }: Connection) {
    await this.db.send(
      new UpdateCommand({
        TableName: this.table,
        Key: { pk: 'c#' + id },
        UpdateExpression:
          'SET player = :player, expires = :expires' + (code ? ', code = :code, seat = :seat' : ''),
        ExpressionAttributeValues: {
          ':player': player,
          ':expires': this.expires(),
          ...(code ? { ':code': code, ':seat': seat } : {}),
        },
      }),
    )
  }
  async dropConnection(id: string) {
    await this.db.send(new DeleteCommand({ TableName: this.table, Key: { pk: 'c#' + id } }))
  }
  claim(id: string, slot: 'call' | 'check' | 'predict', now: number, cutoff: number) {
    return this.conditional(() =>
      this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { pk: 'c#' + id },
          UpdateExpression: 'SET #slot = :now',
          ConditionExpression:
            'attribute_exists(pk) AND ' +
            (cutoff === -Infinity
              ? 'attribute_not_exists(#slot)'
              : '(attribute_not_exists(#slot) OR #slot <= :cutoff)'),
          ExpressionAttributeNames: { '#slot': slot },
          ExpressionAttributeValues: {
            ':now': now,
            ...(cutoff === -Infinity ? {} : { ':cutoff': cutoff }),
          },
        }),
      ),
    )
  }
  async room(code: string) {
    const { Item } = await this.db.send(
      new GetCommand({ TableName: this.table, Key: { pk: 'r#' + code }, ConsistentRead: true }),
    )
    if (!Item) return undefined
    const {
      driver,
      driverPlayer,
      guide,
      guidePlayer,
      last,
      seq,
      decisions,
      driverPick,
      guidePick,
    } = Item
    return {
      code,
      driver,
      driverPlayer,
      guide,
      guidePlayer,
      last,
      seq,
      decisions,
      driverPick,
      guidePick,
    } as RoomRecord
  }
  createRoom({ code, driver, driverPlayer }: RoomRecord) {
    return this.conditional(() =>
      this.db.send(
        new PutCommand({
          TableName: this.table,
          Item: { pk: 'r#' + code, driver, driverPlayer, decisions: [], expires: this.expires() },
          ConditionExpression: 'attribute_not_exists(pk)',
        }),
      ),
    )
  }
  seatGuide(code: string, connection: string, player: string) {
    return this.conditional(() =>
      this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { pk: 'r#' + code },
          UpdateExpression: 'SET guide = :guide, guidePlayer = :player, expires = :expires',
          ConditionExpression: 'attribute_exists(pk) AND attribute_not_exists(guide)',
          ExpressionAttributeValues: {
            ':guide': connection,
            ':player': player,
            ':expires': this.expires(),
          },
        }),
      ),
    )
  }
  vacateGuide(code: string, connection: string) {
    return this.conditional(() =>
      this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { pk: 'r#' + code },
          UpdateExpression: 'REMOVE guide, guidePlayer',
          ConditionExpression: 'guide = :guide',
          ExpressionAttributeValues: { ':guide': connection },
        }),
      ),
    )
  }
  async saveState(code: string, state: Snapshot, seq: number, now: number, gap: number) {
    try {
      const { Attributes } = await this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { pk: 'r#' + code },
          UpdateExpression:
            'SET #last = :state, seq = :seq, stateAt = :now, expires = :expires' +
            (state.phase === 'ready' ? ', decisions = :empty' : '') +
            ' REMOVE driverPick, guidePick',
          ConditionExpression:
            'attribute_exists(pk) AND (attribute_not_exists(seq) OR seq < :seq) AND ' +
            '(attribute_not_exists(stateAt) OR stateAt <= :cutoff OR #last.#phase <> :phase)',
          ExpressionAttributeNames: { '#last': 'last', '#phase': 'phase' },
          ExpressionAttributeValues: {
            ':state': state,
            ':seq': seq,
            ':now': now,
            ':cutoff': now - gap,
            ':phase': state.phase,
            ':expires': this.expires(),
            ...(state.phase === 'ready' ? { ':empty': [] } : {}),
          },
          ReturnValues: 'ALL_OLD',
        }),
      )
      return (Attributes?.last as Snapshot | undefined) ?? null
    } catch (e) {
      if (failed(e)) return false
      throw e
    }
  }
  predict(code: string, seq: number, seat: Seat, id: string, guess: Guess) {
    return this.conditional(() =>
      this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { pk: 'r#' + code },
          UpdateExpression: 'SET #pick = :guess',
          ConditionExpression:
            'seq = :seq AND #last.#phase = :result AND #seat = :id AND attribute_not_exists(#pick)',
          ExpressionAttributeNames: {
            '#pick': seat === 'driver' ? 'driverPick' : 'guidePick',
            '#last': 'last',
            '#phase': 'phase',
            '#seat': seat,
          },
          ExpressionAttributeValues: {
            ':guess': guess,
            ':id': id,
            ':seq': seq,
            ':result': 'result',
          },
        }),
      ),
    )
  }
  async finishLeg(code: string, seq: number, leg: LegReceipt) {
    const update = {
      TableName: this.table,
      Key: { pk: 'r#' + code },
      ConditionExpression:
        'seq = :seq AND attribute_exists(guide) AND (attribute_not_exists(finishedSeq) OR finishedSeq <> :seq)' +
        (leg.before ? ' AND #progress = :before' : ''),
      UpdateExpression: 'SET #progress = :after, finishedSeq = :seq',
      ExpressionAttributeNames: { '#progress': 'progress' },
      ExpressionAttributeValues: {
        ':seq': seq,
        ':after': leg.after,
        ...(leg.before ? { ':before': leg.before } : {}),
      },
    }
    if (!leg.final) {
      await this.conditional(() => this.db.send(new UpdateCommand(update)))
      return null
    }
    // The final receipt and the anonymous score increment succeed together.
    // No room code, player ID or per-player record enters the route row.
    const { day, route, points } = leg.final
    const Key = { pk: 'day#' + day + '#' + route }
    try {
      await this.db.send(
        new TransactWriteCommand({
          TransactItems: [
            { Update: update },
            {
              Update: {
                TableName: this.table,
                Key,
                UpdateExpression: 'SET expires = :ttl ADD #points :one',
                ExpressionAttributeNames: { '#points': 'score' + points },
                ExpressionAttributeValues: {
                  ':one': 1,
                  ':ttl': Math.floor(Date.now() / 1000) + 48 * 3600,
                },
              },
            },
          ],
        }),
      )
    } catch (e) {
      if (
        e instanceof Error &&
        e.name === 'TransactionCanceledException' &&
        e.message.includes('ConditionalCheckFailed')
      )
        return null
      throw e
    }
    const { Item } = await this.db.send(
      new GetCommand({ TableName: this.table, Key, ConsistentRead: true }),
    )
    return Array.from({ length: 13 }, (_, i) => Number(Item?.['score' + i] ?? 0))
  }
  async record(code: string, decision: RoomDecision) {
    try {
      const { Attributes } = await this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { pk: 'r#' + code },
          UpdateExpression: 'SET decisions = list_append(if_not_exists(decisions, :empty), :one)',
          ConditionExpression: 'attribute_exists(pk)',
          ExpressionAttributeValues: { ':empty': [], ':one': [decision] },
          ReturnValues: 'UPDATED_NEW',
        }),
      )
      const all = (Attributes?.decisions ?? []) as RoomDecision[]
      // Keep the item small. A lost trim only leaves a few extra entries.
      if (all.length > keepDecisions * 2)
        await this.db
          .send(
            new UpdateCommand({
              TableName: this.table,
              Key: { pk: 'r#' + code },
              UpdateExpression:
                'REMOVE ' +
                Array.from(
                  { length: all.length - keepDecisions },
                  (_, i) => `decisions[${i}]`,
                ).join(', '),
              ConditionExpression: 'size(decisions) = :size',
              ExpressionAttributeValues: { ':size': all.length },
            }),
          )
          .catch(() => {})
      return all.slice(-keepDecisions)
    } catch (e) {
      if (failed(e)) return []
      throw e
    }
  }
  async deleteRoom(code: string) {
    await this.db.send(new DeleteCommand({ TableName: this.table, Key: { pk: 'r#' + code } }))
  }
}
