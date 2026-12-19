# Kohra

**One drives. One guides.** A two-player browser game about the hardest second of a winter drive: the moment a stopped truck appears out of the fog.

![Kohra's night highway and game menu](docs/night-drive.jpg)

## Why fog

Fog and mist were behind **34,262 road crashes and 14,583 deaths in India in 2022**, about 40 lives a day, and the toll rose from 13,372 the year before ([MoRTH, *Road Accidents in India 2022*, via PTI](https://deccanherald.com/india/fog-ahead-experts-say-refrain-from-speeding-use-blinkers-be-attentive-2834194)). In fog, the road you can see shrinks faster than the road you need to stop. Stopping distance grows with the square of speed.

Kohra makes that invisible maths felt. The driver steers a 3D highway towards Delhi on a laptop. A friend joins from any phone, sees the fog bank ahead and a live stopping estimate (“17.3 m short”), and can radio a warning before the truck is visible. After the drive, both players replay **the same brake delay at two speeds** and see one car stop and the other crash.

![Two windshields show the same brake delay at two speeds alongside the navigator's replay controls](docs/split.jpg)

In our demo the first attempt holds 70 km/h and hits the truck at **47 km/h**. On the **Second chance**, the navigator calls *Slow down*. The driver slows to about 50 km/h, brakes after the same 1.00 s, and stops **7.1 m clear**.

## Built on AWS

One CloudFormation template ([template.yaml](template.yaml)) deploys the whole game to Mumbai (`ap-south-1`) with `npm run deploy`.

![Architecture: CloudFront and S3 serve the game; API Gateway WebSockets feed a Lambda relay backed by DynamoDB and Amazon Verified Permissions; an HTTP API feeds a Lambda debrief that calls Amazon Bedrock; CloudWatch watches all of it](docs/architecture.png)

| Service | What it does in Kohra |
| --- | --- |
| **Amazon CloudFront + S3** | Serves the game worldwide from a private bucket (origin access control). Routes `/api/review` to the debrief API on the same origin. |
| **API Gateway (WebSocket)** | Carries every room message: driver telemetry at 5 Hz, the navigator's radio calls and shared replays. Phones join by QR from any network. |
| **AWS Lambda: relay** | Runs the room logic in [server/relay/core.ts](server/relay/core.ts), the same code the local server uses. |
| **Amazon DynamoDB** | Holds rooms and seats. Conditional writes enforce one navigator per room, newer-state-only and one practice call. TTL clears old rooms. |
| **Amazon Verified Permissions** | Stores four Cedar policies and decides every action by seat and phase. A phone that tries to publish the driver's result is **denied**, and both players see the refusal in the room log. |
| **AWS Lambda: debrief** | Rechecks the drive's three numbers and picks the lesson in code. |
| **Amazon Bedrock (Nova Micro)** | Writes one co-driver sentence. Any number it quotes must match the computed physics, or the line is dropped. |
| **Amazon CloudWatch** | A `Kohra` dashboard plus 7-day logs for both functions. |

Open **Built on AWS · See how** on the menu for the same diagram in the game. Policies, request shapes and costs are in [docs/aws.md](docs/aws.md).

### What the cloud is trusted with

- **Seats, not screens.** The relay derives every identity from the socket and every phase from the driver's last accepted state. Messages can't choose a role, a room or a context. Cedar decides, and an unavailable policy store denies.
- **Physics stays in code.** Stopping distances come from one analytical model ([src/game/drive.ts](src/game/drive.ts)). Bedrock may choose between two applicable lessons and phrase one line, and [checkLine](src/game/review.ts) rejects any number it invents.
- **No personal data.** The debrief receives speed, visibility and brake delay, nothing else. Rooms hold a random player ID per socket and expire within hours.

## Play

You'll need Node.js 22.14 or newer and a WebGL 2 browser for the driver. Run `npm ci` once.

- **Solo:** `npm run dev`, open the address and choose **Drive solo**.
- **Two devices on one network:** `npm run play`, choose **Host a drive** and scan the QR with a phone on the same Wi-Fi. The phone never downloads the 3D engine.
- **Anywhere:** deploy to AWS (below) and share the CloudFront link. The QR then works over mobile data.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | A / D or ← → | Hold a chevron |
| Brake | Space, S or ↓ | Hold Brake |
| Accelerate | W or ↑ | Hold Gas |
| Pause | Esc | Pause |

Release both pedals to hold speed. Once the truck appears, one brake press commits to a full stop. The navigator never sees the truck, only the road, the fog and the stopping estimate.

## Deploy to AWS

This creates billable resources (mostly free-tier sized: on-demand DynamoDB, Lambda, API Gateway, CloudFront). Sign in, then pass the account you expect so the script refuses any other:

```sh
aws login --profile kohra            # or any profile with admin rights for the demo account
npm run deploy -- --account 123456789012
KOHRA_URL=https://<id>.cloudfront.net npm run test:cloud
```

The script bundles both Lambdas, deploys the stack, builds the game with the WebSocket address, uploads it to S3 and invalidates CloudFront. `--model none` skips Bedrock. Cleanup steps are in [docs/aws.md](docs/aws.md#clean-up).

## Verify

```sh
npm test                    # 40 unit tests: physics, replay, Cedar, relay, reviewer, template
npm run build
npm run test:browser        # 4 Playwright journeys against the local relay
```

The relay scenarios also run against **DynamoDB Local** when you set `KOHRA_DYNAMO_ENDPOINT` (see [tests/dynamo.test.ts](tests/dynamo.test.ts)). [tests/template.test.ts](tests/template.test.ts) checks that Verified Permissions stores exactly the policies the local Cedar engine enforces. [tests/browser/cloud.spec.ts](tests/browser/cloud.spec.ts) plays a full round through the deployed stack, including the refused forgery.

## Demo film

`npm run demo:record` drives two real Chromium clients frame by frame, and `npm run demo:cut` adds captions and an original score. Set `KOHRA_URL` to record the deployed stack. Then run `node scripts/aws-proof.mjs` and the cut adds the AWS chapters and real CLI answers. See [docs/demo.md](docs/demo.md).

## Honest limits

This is a simplified game: constant speed during the brake delay, then a constant 5 m/s² on a level road. It shows how stopping distance grows with speed. It can't measure real reflexes or tell anyone what speed is safe.

## Credits

React, Three.js, Vite, ws, Cedar, the AWS SDK for JavaScript, Lucide, qrcode.react, Fontsource, Playwright and FFmpeg. Licences are in [public/THIRD_PARTY.txt](public/THIRD_PARTY.txt). Winter Hacks write-up: [docs/submission.md](docs/submission.md).
