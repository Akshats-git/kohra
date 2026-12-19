// Query the deployed stack with the AWS CLI and save the real answers for the
// film's "Live on AWS" card. Run after a recorded round so the metrics are fresh.
//   node scripts/aws-proof.mjs [--profile kohra] [--region ap-south-1] [--stack kohra]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const { values: args } = parseArgs({
  options: {
    profile: { type: 'string', default: process.env.KOHRA_PROFILE ?? 'kohra' },
    region: { type: 'string', default: process.env.KOHRA_REGION ?? 'ap-south-1' },
    stack: { type: 'string', default: 'kohra' },
  },
})
const aws = (...a) =>
  JSON.parse(
    execFileSync(
      'aws',
      [...a, '--profile', args.profile, '--region', args.region, '--output', 'json'],
      {
        encoding: 'utf8',
      },
    ),
  )
const outputs = JSON.parse(readFileSync('.build/outputs.json', 'utf8'))
const hour = {
  start: new Date(Date.now() - 3 * 3600e3).toISOString(),
  end: new Date().toISOString(),
}
function metric(namespace, name, dimensions, stat = 'Sum') {
  const extended = stat.startsWith('p')
  const result = aws(
    'cloudwatch',
    'get-metric-statistics',
    '--namespace',
    namespace,
    '--metric-name',
    name,
    '--dimensions',
    ...dimensions.map(([k, v]) => `Name=${k},Value=${v}`),
    '--start-time',
    hour.start,
    '--end-time',
    hour.end,
    '--period',
    '10800',
    ...(extended ? ['--extended-statistics', stat] : ['--statistics', stat]),
  )
  const point = result.Datapoints[0]
  if (!point) return 0
  return extended ? point.ExtendedStatistics[stat] : point[stat]
}
const lines = []
const say = (command, answer) => {
  lines.push({ command, answer })
  console.log('$ ' + command + '\n  ' + answer)
}

const stack = aws('cloudformation', 'describe-stacks', '--stack-name', args.stack).Stacks[0]
const resources = aws(
  'cloudformation',
  'list-stack-resources',
  '--stack-name',
  args.stack,
).StackResourceSummaries
say(
  `aws cloudformation describe-stacks --stack-name ${args.stack}`,
  `${stack.StackStatus} · ${resources.length} resources · ${args.region}`,
)
if (outputs.PolicyStoreId) {
  const policies = aws(
    'verifiedpermissions',
    'list-policies',
    '--policy-store-id',
    outputs.PolicyStoreId,
  ).policies.map((p) => p.definition.static.description)
  say(
    'aws verifiedpermissions list-policies --policy-store-id ' + outputs.PolicyStoreId,
    policies.sort().join(' · '),
  )
} else {
  const engine = aws(
    'lambda',
    'get-function-configuration',
    '--function-name',
    'kohra-relay',
    '--query',
    'Environment.Variables.ROOM_AUTHORIZATION',
  )
  say(
    'aws lambda get-function-configuration --function-name kohra-relay --query Environment.Variables.ROOM_AUTHORIZATION',
    engine,
  )
}
const relay = metric('AWS/Lambda', 'Invocations', [['FunctionName', 'kohra-relay']])
const p90 = metric('AWS/Lambda', 'Duration', [['FunctionName', 'kohra-relay']], 'p90')
say(
  'aws cloudwatch get-metric-statistics … kohra-relay',
  `${Math.round(relay).toLocaleString('en-IN')} relay invocations · p90 ${Math.round(p90)} ms`,
)
const api = /wss:\/\/([a-z0-9]+)\./.exec(outputs.RoomUrl)[1]
const messages = metric('AWS/ApiGateway', 'MessageCount', [
  ['ApiId', api],
  ['Stage', 'live'],
])
const connects = metric('AWS/ApiGateway', 'ConnectCount', [
  ['ApiId', api],
  ['Stage', 'live'],
])
say(
  'aws cloudwatch get-metric-statistics … ApiId ' + api,
  `${Math.round(connects)} sockets · ${Math.round(messages).toLocaleString('en-IN')} room messages`,
)
const review = metric('AWS/Lambda', 'Invocations', [['FunctionName', 'kohra-review']])
say('aws cloudwatch get-metric-statistics … kohra-review', `${Math.round(review)} debriefs checked`)
mkdirSync('work', { recursive: true })
writeFileSync(
  'work/aws-proof.json',
  JSON.stringify({ at: new Date().toISOString(), site: outputs.SiteUrl, lines }, null, 2),
)
console.log('Saved work/aws-proof.json')
