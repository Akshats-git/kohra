# Kohra

**One drives. One guides.** A two-player browser game set on a foggy winter drive to Delhi. Can a passenger change the ending before either friend sees the truck?

![Kohra's night highway and game menu](docs/night-drive.jpg)

## Road trip for two

Choose **Host a drive**. Once a friend joins on their phone, choose **Road trip · 3 legs**. The laptop sees two highway signs. The phone sees one instruction. If it says *Avoid Fish*, the driver must take the other lane. Say it aloud or tap the radio. Drivers can tap a sign or press A / D. Confirm a choice at each gate, even if you want to stay in the same lane.

![The navigator calls Avoid Fish and the driver selects Peak](docs/road-trip.jpg)

Each leg has two gates and a surprise stop. Hold the brake to slow down, release to cruise and tap once when the obstacle appears. Each correct sign earns one point. Each safe stop earns two. The road gets foggier from Murthal to Kundli to Delhi. Try for **12/12**.

Pass the phone and switch chairs between legs. The laptop stays connected as the driver. After Delhi, either friend can save a [postcard](docs/postcard.png). Another pair can host their own room and enter the postcard's four-character route code to face the same challenge. Leave the field empty for a surprise trip.

## Why fog

India recorded **34,262 crashes and 14,583 deaths in foggy or misty conditions** in 2022. The figures describe the weather at the time of the crashes. See [MoRTH, *Road Accidents in India 2022*, table 3.8](https://morth.nic.in/sites/default/files/RA_2022_30_Oct.pdf?ref=dataforindia.com#page=70).

Two students are driving back to Delhi after exams. The first fog bank lifts. The driver can see farther, but the navigator's phone already shows another bank ahead. At 70 km/h with a one-second delay, the game's forecast changes from **10.7 m clear** to **17.3 m short**. When would you call your friend?

![Two windshields show the same brake delay at two speeds alongside the navigator's replay controls](docs/split.jpg)

In the scripted demo the first attempt holds 70 km/h and hits the truck at **47 km/h**. On the **Second chance**, the navigator calls *Slow down*. The call arrives 12.2 simulated seconds before the truck appears. The driver slows to about 50 km/h, brakes after the same 1.00 s, and stops **7.1 m clear**.

Both friends can launch the 3D comparison. Choose **Both drives** to line up the recorded attempts at first sight. **What if** tests another entry speed. **Save drives** downloads a [PNG of the two actual attempts](docs/two-drives.png) and the key call, even if you've moved the slider. It leaves out the room code.

## Stop or hit?

One more decision after the drive. Pick **Stop or hit?** on either screen to try a surprise entry speed in the same fog. The game chooses a close call and shows the brake delay up front. If the driver never braked or the delay exceeded four seconds, the challenge uses a labelled one-second assumption.

Each seat gets one pick. The other player sees **Your turn** and finds out what you chose only after making their own prediction. An animated replay shows the distance travelled before braking, the braking distance and the outcome. You can play solo, skip the challenge or start the next drive at any time.

![Both players compare their predictions on the same stretch of road](docs/prediction.jpg)

## Built on AWS

The film shows **Cedar**, the AWS open-source authorization engine, running on the local relay. The phone can send a warning and start a replay. When it tries to publish the driver's result, Cedar refuses and both screens show [the decision](docs/cedar.png). Try it from the Cedar button on the results screen.

The diagram describes the optional cloud deployment in [template.yaml](template.yaml). It uses the same room logic and Cedar policies. The local demo works without an AWS account.

![Architecture: CloudFront and S3 serve the game; API Gateway WebSockets feed a Lambda relay backed by DynamoDB and Amazon Verified Permissions; an HTTP API feeds a Lambda debrief that calls Amazon Bedrock; CloudWatch watches all of it](docs/architecture.png)

| Service | What it does in Kohra |
| --- | --- |
| **Amazon CloudFront + S3** | Serves the game worldwide from a private bucket (origin access control). Routes `/api/review` to the debrief API on the same origin. |
| **API Gateway (WebSocket)** | Carries every room message: driver telemetry at 5 Hz, the navigator's radio calls and shared replays. Phones join by QR from any network. |
| **AWS Lambda: relay** | Runs the room logic in [server/relay/core.ts](server/relay/core.ts), the same code the local server uses. |
| **Amazon DynamoDB** | Holds rooms and seats. Conditional writes enforce one navigator per room, newer-state-only and one practice call. TTL clears old rooms. |
| **Amazon Verified Permissions** | Stores five Cedar policies and decides every action by seat and phase. A phone that tries to publish the driver's result is **denied**, and both players see the refusal in the room log. |
| **AWS Lambda: debrief** | Rechecks the drive's three numbers and picks the lesson in code. |
| **Amazon Bedrock (Nova Micro)** | Writes one co-driver sentence. Any number it quotes must match the computed physics, or the line is dropped. |
| **Amazon CloudWatch** | A `Kohra` dashboard plus 7-day logs for both functions. |

Open **Built on AWS · See how** on the menu for the same diagram in the game. Policies, request shapes and costs are in [docs/aws.md](docs/aws.md).

### What the cloud is trusted with

- **Seat checks.** The relay derives every identity from the socket and every phase from the driver's last accepted state. The relay builds the authorization context. Cedar decides, and an unavailable policy store denies.
- **Physics stays in code.** Stopping distances come from one analytical model ([src/game/drive.ts](src/game/drive.ts)). Bedrock may choose between two applicable lessons and phrase one line, and [checkLine](src/game/review.ts) rejects any number it invents.
- **Minimal replay input.** The debrief receives speed, visibility and brake delay, nothing else. Rooms hold a random player ID per socket and have a time to live for cleanup.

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

Hold a pedal through the countdown to start with it engaged. Release both pedals to hold speed. Once the truck appears, one brake press commits to a full stop. During the approach the navigator sees the road, the fog and the stopping estimate. The truck location stays hidden. A car and van pass on the other side of the median, with light and sound following their movement. Reduced-motion mode omits the passing vehicles.

## Deploy to AWS

Deploying creates a public site and billable resources. Check the account and budget first. The script requires the expected account number.

```sh
aws login --profile kohra
npm run deploy -- --account 123456789012
KOHRA_URL=$(node -p "require('./.build/outputs.json').SiteUrl") npm run test:cloud
```

The script bundles both Lambdas, deploys the stack, builds the game with the WebSocket address, uploads it to S3 and invalidates CloudFront. `--model none` skips Bedrock. Cleanup steps are in [docs/aws.md](docs/aws.md#clean-up).

## Verify

```sh
npm test                    # physics, replay, Cedar, relay, reviewer and template checks
npm run build
npm run test:browser        # 5 Playwright journeys against the local relay
```

Nine additional checks run against **DynamoDB Local** when you set `KOHRA_DYNAMO_ENDPOINT` (see [tests/dynamo.test.ts](tests/dynamo.test.ts)). [tests/template.test.ts](tests/template.test.ts) checks that Verified Permissions stores exactly the policies the local Cedar engine enforces. [tests/browser/cloud.spec.ts](tests/browser/cloud.spec.ts) is a separate smoke test for a deployed stack.

## Demo film

`npm run demo:record` drives two real Chromium clients frame by frame, and `npm run demo:cut` adds captions and an original score. Set `KOHRA_URL` to record the deployed stack. Then run `node scripts/aws-proof.mjs` and the cut adds the AWS chapters and real CLI answers. For the extended cut, run `npm run demo:trip` and `npm run demo:cut -- --trip` after recording Classic. See [docs/demo.md](docs/demo.md).

## Honest limits

This is a simplified game: constant speed during the brake delay, then a constant 5 m/s² on a level road. It shows how stopping distance grows with speed. It can't measure real reflexes or tell anyone what speed is safe.

## Credits

React, Three.js, Vite, ws, Cedar, the AWS SDK for JavaScript, Lucide, qrcode.react, Fontsource, Playwright and FFmpeg. Licences are in [public/THIRD_PARTY.txt](public/THIRD_PARTY.txt). Winter Hacks write-up: [docs/submission.md](docs/submission.md).
