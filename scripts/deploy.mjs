// Deploy Kohra to AWS with one command, after checking which account you are in.
//
//   npm run deploy -- --account 123456789012
//
// Options: --profile kohra · --region ap-south-1 · --stack kohra
//          --model apac.amazon.nova-micro-v1:0 (or --model none to skip Bedrock)
//
// Creates billable resources: CloudFront, S3, API Gateway, Lambda, DynamoDB,
// Verified Permissions, CloudWatch and (optionally) Bedrock calls.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const { values: args } = parseArgs({
  options: {
    account: { type: 'string' },
    profile: { type: 'string', default: process.env.KOHRA_PROFILE ?? 'kohra' },
    region: { type: 'string', default: process.env.KOHRA_REGION ?? 'ap-south-1' },
    stack: { type: 'string', default: 'kohra' },
    model: { type: 'string', default: 'apac.amazon.nova-micro-v1:0' },
  },
})
const { profile, region, stack } = args
const model = args.model === 'none' ? '' : args.model
const aws = (...a) =>
  execFileSync('aws', [...a, '--profile', profile, '--region', region], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
const run = (cmd, a, env = {}) =>
  execFileSync(cmd, a, { stdio: 'inherit', env: { ...process.env, ...env } })
const step = (text) => console.log('\n\x1b[33m▸ ' + text + '\x1b[0m')

step('Checking the AWS account')
const account = aws('sts', 'get-caller-identity', '--query', 'Account', '--output', 'text')
if (!args.account || args.account !== account) {
  console.error(
    `Profile "${profile}" is signed in to account ${account}. ` +
      `Re-run with --account ${account} if that is the account you mean to deploy to.`,
  )
  process.exit(1)
}
console.log(`Account ${account} · ${region} · stack ${stack} · model ${model || 'none'}`)

step('Bundling the relay and reviewer Lambdas')
run('npm', ['run', 'build:lambdas'])

step('Packaging')
const artifacts = `kohra-deploy-${account}-${region}`
try {
  aws('s3api', 'head-bucket', '--bucket', artifacts)
} catch {
  aws(
    's3api',
    'create-bucket',
    '--bucket',
    artifacts,
    ...(region === 'us-east-1'
      ? []
      : ['--create-bucket-configuration', `LocationConstraint=${region}`]),
  )
  aws(
    's3api',
    'put-public-access-block',
    '--bucket',
    artifacts,
    '--public-access-block-configuration',
    'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true',
  )
  aws(
    's3api',
    'put-bucket-lifecycle-configuration',
    '--bucket',
    artifacts,
    '--lifecycle-configuration',
    JSON.stringify({
      Rules: [{ ID: 'expire', Status: 'Enabled', Filter: {}, Expiration: { Days: 14 } }],
    }),
  )
}
mkdirSync('.build', { recursive: true })
aws(
  'cloudformation',
  'package',
  '--template-file',
  'template.yaml',
  '--s3-bucket',
  artifacts,
  '--s3-prefix',
  stack,
  '--output-template-file',
  '.build/packaged.yaml',
)

step('Deploying the stack (a new CloudFront distribution takes several minutes)')
run('aws', [
  'cloudformation',
  'deploy',
  '--template-file',
  '.build/packaged.yaml',
  '--stack-name',
  stack,
  '--capabilities',
  'CAPABILITY_IAM',
  'CAPABILITY_AUTO_EXPAND',
  '--parameter-overrides',
  `CoachModel=${model}`,
  '--no-fail-on-empty-changeset',
  '--tags',
  'project=kohra',
  '--profile',
  profile,
  '--region',
  region,
])
const outputs = Object.fromEntries(
  JSON.parse(
    aws('cloudformation', 'describe-stacks', '--stack-name', stack, '--query', 'Stacks[0].Outputs'),
  ).map((o) => [o.OutputKey, o.OutputValue]),
)
writeFileSync('.build/outputs.json', JSON.stringify(outputs, null, 2))

step('Building the game for ' + outputs.SiteUrl)
run('npm', ['run', 'build'], { VITE_ROOM_URL: outputs.RoomUrl })

step('Uploading to S3')
const bucket = 's3://' + outputs.SiteBucketName
aws(
  's3',
  'sync',
  'dist/assets',
  bucket + '/assets',
  '--delete',
  '--cache-control',
  'public,max-age=31536000,immutable',
)
aws(
  's3',
  'sync',
  'dist',
  bucket,
  '--delete',
  '--exclude',
  'assets/*',
  '--exclude',
  'index.html',
  '--cache-control',
  'public,max-age=300',
)
aws('s3', 'cp', 'dist/index.html', bucket + '/index.html', '--cache-control', 'no-cache')
aws(
  'cloudfront',
  'create-invalidation',
  '--distribution-id',
  outputs.DistributionId,
  '--paths',
  '/index.html',
  '/',
)

console.log(`
\x1b[32mKohra is live\x1b[0m
  Play       ${outputs.SiteUrl}
  Rooms      ${outputs.RoomUrl}
  Dashboard  ${outputs.DashboardUrl}

Check it end to end:  KOHRA_URL=${outputs.SiteUrl} npm run test:cloud`)
