# Kohra on AWS

The demo runs the local relay and Cedar WebAssembly. The following guide describes the optional AWS deployment. The repository includes tests against DynamoDB Local and a separate smoke test for a live deployment.

[template.yaml](../template.yaml) is one AWS SAM / CloudFormation template. It deploys the game, the room relay, the policy store and the debrief to a single region. `npm run deploy` runs every step.

![Architecture diagram](architecture.png)

## Rooms: API Gateway WebSockets, Lambda, DynamoDB

The browser connects to the WebSocket stage `wss://<api>.execute-api.<region>.amazonaws.com/live`. The address is baked into the build as `VITE_ROOM_URL`. API Gateway sends `$connect`, `$disconnect` and every frame (`$default`) to the `kohra-relay` Lambda ([server/cloud/relay.ts](../server/cloud/relay.ts)).

The Lambda runs the same relay as the local server ([server/relay/core.ts](../server/relay/core.ts)). Only three adapters differ:

| | Local (`npm run play`) | AWS |
| --- | --- | --- |
| Transport | `ws` in the Vite server | API Gateway `@connections` |
| Rooms | process memory | DynamoDB ([server/cloud/dynamo.ts](../server/cloud/dynamo.ts)) |
| Cedar | `@cedar-policy/cedar-wasm` | Amazon Verified Permissions ([server/cloud/avp.ts](../server/cloud/avp.ts)) |

API Gateway can invoke Lambda for two frames from one socket at the same time, so the rules that matter under concurrency are conditional writes:

- **One navigator per room:** `attribute_not_exists(guide)` when a phone joins.
- **Newer state only:** each driver frame carries a sequence number. The store drops older frames. The phone also tracks the highest sequence it received, including on reconnect, so a slow send cannot undo a newer result.
- **One practice call, rate-limited radio:** per-connection claims with timestamps.
- **Clean-up:** items carry an `expires` TTL a few hours ahead. The driver leaving deletes the room and closes the navigator's socket.

The browser sends a keepalive every four minutes because API Gateway closes WebSockets that stay idle for ten. Each `$connect` must come from the CloudFront origin.

## Permissions: Amazon Verified Permissions

The policy store holds five static Cedar policies. They are the same text as [server/policies.ts](../server/policies.ts), and [tests/template.test.ts](../tests/template.test.ts) fails if the two drift apart.

| Policy | Who | When |
| --- | --- | --- |
| `radio-check` | current navigator | in the lobby, before the countdown |
| `driver-telemetry` | driver | always (state and the final result) |
| `early-warning` | current navigator | during the drive, before the obstacle is visible |
| `post-drive-comparison` | current navigator | on the results screen |
| `blind-prediction` | driver or current navigator | on the results screen |

For each action the relay calls `IsAuthorized` with facts it derived itself:

- the principal is `Player::"<random id for this socket>"`
- the resource is `Room::"<code>"`, with `driver` and `guide` entity attributes
- the context is `{ phase, seen }` from the driver's last accepted state

The relay derives the seat from the socket and checks the latest accepted driver state. An error or timeout counts as a denial. The driver still owns the simulation and its telemetry. Cedar controls permissions and does not detect cheating by the driver.

The room log (**Cedar** on the Classic results screen) shows each decision with its policy, the time the engine took, and **Deny** rows. Use **Try to publish the driver's result** on the phone to watch the policy store refuse a forged result. The driver's matching button tries to start the navigator's comparison.

### Road trip radio

The driver sends the current clue, the gate results and a short score history in the room snapshot. The phone receives no lane mapping or upcoming obstacle. The relay checks that a route call matches the current clue and applies the same `early-warning` policy as the slowdown button. The driver discards a call that arrives after its gate has locked. The latest snapshot restores the current leg on a replacement phone.

The final ticket includes a four-character route code. It deterministically recreates the course in a different room. Joining a live room still requires the separate six-digit room code. The browser draws the postcard locally.

### One prediction per seat

The driver publishes a small variant number alongside the finished drive. Both clients calculate the same hypothetical entry speed. A prediction sends only the result sequence and one choice, `stop` or `hit`. The relay asks Cedar to check the seat and phase. A conditional write checks the current socket, result sequence, phase and whether this seat has already answered.

The relay sends each seat its own choice. The other choice appears as `locked` until that seat answers too. A replacement phone inherits the navigator seat's existing pick for this result. Each new driver state removes both picks. The log identifies the seat and policy without recording the answer. This is a casual challenge with a known physics model. Players can still calculate the result independently or look at each other's screens.

## Debrief: HTTP API, Lambda, Bedrock

CloudFront forwards `POST /api/review` to an HTTP API (throttled to 4 requests/s, burst 10) and the `kohra-review` Lambda ([server/reviewer.ts](../server/reviewer.ts)):

1. It accepts only `{ speed, visibility, reaction }` and recomputes the stop in code.
2. It picks the lesson deterministically.
3. If `CoachModel` is set, it sends the computed facts to Bedrock's Converse API and asks for JSON: `{ lesson, line }`.
4. The model can switch only between two lessons that both apply. Its line is kept only if every number in it matches a computed fact at the precision written ([checkLine](../src/game/review.ts)). Otherwise the response is the deterministic lesson, labelled *AWS Lambda*.

Each warm container also caps its model calls per hour. The default model is the Asia-Pacific inference profile for Amazon Nova Micro (`apac.amazon.nova-micro-v1:0`).

## Deploy

Prerequisites: AWS CLI v2, Node.js 22.14+, and a profile signed in to the account you intend to use.

```sh
aws login --profile kohra
npm run deploy -- --account <12-digit account id>
```

Options: `--profile`, `--region` (default `ap-south-1`), `--stack` (default `kohra`), `--model <id>` or `--model none`.

The script:

1. Refuses to continue unless `--account` matches the signed-in account.
2. Bundles both Lambdas with esbuild.
3. Creates a private artifacts bucket. Its objects expire after 14 days.
4. Packages and deploys the template.
5. Builds the game against the new WebSocket stage, syncs `dist/` to the site bucket and invalidates CloudFront.

The first deploy waits several minutes for CloudFront. Outputs are saved to `.build/outputs.json`.

Then check the stack end to end with two real browsers:

```sh
KOHRA_URL=$(node -p "require('./.build/outputs.json').SiteUrl") npm run test:cloud
node scripts/aws-proof.mjs   # real CLI answers for the film's "Live on AWS" card
```

The CloudWatch dashboard is called **Kohra**. Its URL is in the `DashboardUrl` output.

## Cost

The local relay needs no deployed services. Cloud deployment can incur charges. A 30-second drive at five telemetry updates per second produces about 150 driver updates, plus replies, room events, permission checks, storage operations and the debrief. Actual usage varies with retries, connections and replay activity. Check pricing for the selected region, remaining credits and budget alerts before deploying. Delete the demo stack when finished.

## Clean up

```sh
B=$(node -p "require('./.build/outputs.json').SiteBucketName")
aws s3 rm "s3://$B" --recursive --profile kohra --region ap-south-1
aws cloudformation delete-stack --stack-name kohra --profile kohra --region ap-south-1
aws cloudformation wait stack-delete-complete --stack-name kohra --profile kohra --region ap-south-1
```

The artifacts bucket `kohra-deploy-<account>-<region>` empties itself within 14 days. Delete it once it's empty.

## Without an AWS account

`npm run play` keeps everything local. The same relay runs with rooms in memory and the same Cedar policies in the WebAssembly engine. The debrief falls back to the deterministic lesson. Set `KOHRA_REVIEW_ARN` to have the local server invoke a deployed `kohra-review` function with the `kohra` profile instead.
