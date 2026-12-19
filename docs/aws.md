# Kohra on AWS

[Play the Mumbai deployment](https://prbouph2g0.execute-api.ap-south-1.amazonaws.com). A single [SAM / CloudFormation template](../template.yaml) provisions the game, room relay, database, debrief and dashboard. The recorded demo uses the local relay and the same Cedar policies.

## HTTPS delivery

In the regional stack, API Gateway sends GET requests to [`kohra-files`](../server/cloud/files.ts). It reads only game paths from a private S3 bucket with all four public access blocks enabled. Its role can read objects but cannot list the bucket. The HTML is served fresh and hashed assets are immutable. A deployment uploads assets before replacing the entry page. Older bundles remain available for players who have the game open.

The optional `--delivery cloudfront` path uses CloudFront with origin access control. CloudFront needs account verification on the current account. Managed Verified Permissions is also unavailable on this plan. The regional configuration needs neither of those services.

![Architecture diagram](architecture.png)

## Rooms: API Gateway WebSockets, Lambda, DynamoDB

The browser connects to the WebSocket stage `wss://<api>.execute-api.<region>.amazonaws.com/live`. The address is baked into the build as `VITE_ROOM_URL`. API Gateway sends `$connect`, `$disconnect` and every frame (`$default`) to the `kohra-relay` Lambda ([server/cloud/relay.ts](../server/cloud/relay.ts)).

The Lambda runs the same relay as the local server ([server/relay/core.ts](../server/relay/core.ts)). Local and cloud play share a protocol and authorization rules.

| | Local (`npm run play`) | AWS |
| --- | --- | --- |
| Transport | `ws` in the Vite server | API Gateway `@connections` |
| Rooms | process memory | DynamoDB ([server/cloud/dynamo.ts](../server/cloud/dynamo.ts)) |
| Cedar | `@cedar-policy/cedar-wasm` | Same WebAssembly engine in Lambda, or [Amazon Verified Permissions](../server/cloud/avp.ts) with `--authorization verified` |

API Gateway can invoke Lambda for two frames from one socket at the same time, so the rules that matter under concurrency are conditional writes:

- **One navigator per room:** `attribute_not_exists(guide)` when a phone joins.
- **Newer state only:** each driver frame carries a sequence number. The store drops older frames. The phone also tracks the highest sequence it received, including on reconnect, so a slow send cannot undo a newer result.
- **One practice call, rate-limited radio:** per-connection claims with timestamps.
- **Clean-up:** items carry an `expires` TTL a few hours ahead. The driver leaving deletes the room and closes the navigator's socket.

The browser sends a keepalive every four minutes because API Gateway closes WebSockets that stay idle for ten. The relay checks each `$connect` request against the deployed game origin. A room code is a temporary invitation. Anyone who knows it can claim a free seat.

## Cedar permissions

Lambda runs the five Cedar policies in [server/policies.ts](../server/policies.ts). The optional managed policy store uses the same statements. [Template tests](../tests/template.test.ts) fail if the two drift apart.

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

The room log (**Cedar** on the Classic results screen) shows each decision with its policy, the time the engine took, and **Deny** rows. Use **Try to publish the driver's result** on the phone to watch Cedar refuse a forged result. The driver's matching button tries to start the navigator's comparison.

### Road trip radio

The driver sends the current clue, the gate results and a short score history in the room snapshot. The phone receives no lane mapping or upcoming obstacle. The relay checks that a route call matches the current clue and applies the same `early-warning` policy as the slowdown button. The driver discards a call that arrives after its gate has locked. The latest snapshot restores the current leg on a replacement phone.

The final ticket includes a four-character route code. It deterministically recreates the course in a different room. Joining a live room still requires the separate six-digit room code. The browser draws the postcard locally.

### Daily standings and friend challenges

[Daily routes](../src/game/daily.ts) rotate at midnight in Delhi. Each route has its own standings for that date. Both players receive the rank, number tied, total finishes and best score after a counted trip. Another attempt counts as another finish. This is a casual leaderboard and the driver still supplies lane inputs.

The relay [checks the result](../server/relay/standings.ts) and records each accepted leg with the room sequence and prior progress. The final DynamoDB transaction advances the room and increments one of 13 point totals for that route and date. A replay of the same result cannot increment the tally again. The tally stores no player names or room codes and has a 48-hour TTL. An unavailable ranking leaves the local score intact.

A challenge link contains only a route and a target from 0 to 12. It opens the menu and lets the recipient host a fresh room. Targets are editable and never change the standings. Players can share through the device's native share sheet or copy the link.

### One prediction per seat

The driver publishes a small variant number alongside the finished drive. Both clients calculate the same hypothetical entry speed. A prediction sends only the result sequence and one choice, `stop` or `hit`. The relay asks Cedar to check the seat and phase. A conditional write checks the current socket, result sequence, phase and whether this seat has already answered.

The relay sends each seat its own choice. The other choice appears as `locked` until that seat answers too. A replacement phone inherits the navigator seat's existing pick for this result. Each new driver state removes both picks. The log identifies the seat and policy without recording the answer. This is a casual challenge with a known physics model. Players can still calculate the result independently or look at each other's screens.

## Debrief: HTTP API, Lambda, Bedrock

API Gateway routes `POST /api/review` to the [reviewer Lambda](../server/reviewer.ts). This route is throttled to 4 requests/s with a burst of 10.

1. It accepts only `{ speed, visibility, reaction }` and recomputes the stop in code.
2. It picks the lesson deterministically.
3. If `CoachModel` is set, it sends the computed facts to Bedrock's Converse API and asks for JSON: `{ lesson, line }`.
4. The model can switch only between two lessons that both apply. Its line is kept only if every number in it matches a computed fact at the precision written ([checkLine](../src/game/review.ts)). Otherwise the response is the deterministic lesson, labelled *AWS Lambda*.

[One DynamoDB counter](../server/cloud/coachQuota.ts) reserves up to 300 model attempts per Delhi date across all Lambda instances. Its TTL is 48 hours. The review role can update only the `coach#` partition keys. The relay has access to the room, connection and standings keys. An unavailable counter, unavailable model or exhausted allowance falls back to the computed lesson. The Mumbai deployment returned this Lambda fallback during testing while AWS account verification for Bedrock was pending.

The default model is the Asia-Pacific inference profile for Amazon Nova Micro (`apac.amazon.nova-micro-v1:0`).

## Deploy

Prerequisites: AWS CLI v2, Node.js 22.14+, and a profile signed in to the account you intend to use.

```sh
aws login --profile kohra
npm run deploy -- --account <12-digit account id>
```

The script accepts `--delivery regional|cloudfront`, `--authorization cedar|verified`, `--profile`, `--region` (default `ap-south-1`), `--stack` (default `kohra`), `--model <id>` or `--model none`.

For a frontend change, add `--site-only` to the deploy command. It checks the account and reads the active stack outputs without modifying the infrastructure.

A full deploy follows these steps.

1. Refuses to continue unless `--account` matches the signed-in account.
2. Bundles all three Lambdas with esbuild.
3. Creates a private artifacts bucket. Its objects expire after 14 days.
4. Packages and deploys the template.
5. Builds the game against the new WebSocket stage, syncs `dist/` to the site bucket and invalidates CloudFront if selected.

Outputs are saved to `.build/outputs.json`.

Run both deployed journeys with Playwright Chromium. Classic tests a real invitation, a radio call, a denied action and the debrief. Road trip plays a synthetic round on the fixed QA route `DL44`, checks rankings, downloads matching postcards and opens a fresh challenge. The synthetic finish counts in that route's daily totals.

```sh
KOHRA_URL=$(node -p "require('./.build/outputs.json').SiteUrl") npm run test:cloud
```

The **Kohra** CloudWatch dashboard tracks connections, relay activity, DynamoDB, reviewer calls, HTTP requests and errors. Its URL is in the `DashboardUrl` output.

### Deployment check · 20 December 2026

During automated two-browser tests in Mumbai, a 20-minute CloudWatch query ending around 00:17 IST returned 682 relay Lambda invocations, zero Lambda errors and about 52 ms at the 90th percentile for Lambda duration. These are function metrics. They exclude the network trip between devices and do not establish capacity or count human players. The browser tests separately check that a warning reaches the driver, that a navigator cannot publish results and that both clients get the same final standings.

## Cost

The local relay needs no deployed services. The daily Bedrock limit only bounds model requests. API Gateway throttles HTTP traffic at 40 requests/s with a burst of 80 and WebSocket traffic at 50/s with a burst of 100. These throttles do not set a spending limit. Cloud deployment can incur charges. A 30-second drive at five telemetry updates per second produces about 150 driver updates, plus replies, room events, permission checks, storage operations and the debrief. Actual usage varies with retries, connections and replay activity. Check pricing for the selected region, remaining credits and budget alerts before deploying. Delete the demo stack when finished.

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
