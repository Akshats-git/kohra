# Kohra

One drives. One guides. On the way back to Delhi, visibility drops and a truck comes into view. Could the same driver have stopped with the same reaction time at a different speed?

![Kohra's night highway and game menu](docs/night-drive.jpg)

In our [two-player demo](docs/demo.md) the car approaches at 70 km/h and hits the truck at **47 km/h**. The players choose **Second chance**. This time the navigator calls **Slow down** and the driver slows to about 50 km/h before seeing the truck. The car stops **7.1 m clear**. Both runs use the same road and a scripted one-second brake delay.

![Two windshields show the same brake delay at two speeds alongside the navigator's replay controls](docs/split.jpg)

## Play

You'll need Node.js 22.14 or newer and a WebGL 2 browser for the driver. Run `npm ci` once after cloning.

- **Solo** — Run `npm run dev`, open the printed address and choose **Drive solo**.
- **Two devices** — Connect to the same trusted Wi-Fi. Run `npm run play`. Open the printed network address on the driver device and select **Host a drive**. Scan its QR on the other device. This opens the navigator without downloading the 3D engine or starting WebGL. You can also open the network address there and choose **Join room** with the six-digit code. Once the laptop shows **Navigator linked**, try **Test “Slow down”** on the phone. The driver can start immediately. This optional radio check stays out of the drive history.
- **If the QR fails** — Use the same network URL on both devices. Some campus networks isolate clients. A private hotspot can work better. Switch back to the driver's screen to resume if the game pauses.

The two-device command serves the build on all local interfaces. Stop it with Ctrl+C. Rooms live in memory and close when the driver leaves. Use this relay on a trusted network only. The game runs without AWS sign-in by default.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Adjust lane position | A / D or left / right | Hold a chevron |
| Brake | Space, S or down | Hold Brake |
| Accelerate | W or up | Hold Gas |
| Pause and resume | Esc | Pause or Resume |

Release both pedals to hold your speed. The car follows the bend with light steering assistance. Once the truck appears, one brake press commits to a full stop. The navigator sees the bend and upcoming visibility, and can send warnings before the truck is visible.

The navigator compares the visibility in the next fog bank with a simulated stop at the displayed speed after a one-second delay. At 70 km/h that stop takes 57.3 m. With only 40 m visible, the navigator sees **17.3 m short**. They can call **Slow down** and see the estimate change as the driver responds. The white tick marks the end of the visible road. The navigator never sees the hidden truck's position.

## What the replay means

**Second chance** restarts the same bend, fog and truck position from 70 km/h. **Both drives** compares the latest attempt with the previous one from the instant the truck appeared in each. Each car keeps its own approach speed and brake delay. Only the latest pair is available. **New road** starts a randomized stretch and clears the comparison.

**What if** is available after every drive. The first lane shows the recorded drive. The second starts at the displayed speed when the first warning reached the driver, if that speed changed and is within the slider range. Otherwise it starts 20 km/h faster after a stop or slower after a collision, within the slider limits. Drag **What if** to explore another speed. Pause or scrub the shared clock to see where each car started braking.

Choose **Watch in 3D** on the driver’s screen to compare both windshields. The navigator can set a comparison on their phone and tap **Play on driver’s screen** to start it for the driver. Use the back arrow to return to the chart. In multiplayer, **Cedar** shows which room actions the relay approved this round.

In **What if**, both lanes use the same visibility, recorded brake delay and constant braking of 5 m/s². The model assumes a level road and constant speed during the delay. If you never braked, both cars coast by default. You can try a hypothetical one-second delay on the second car alone. Neither changing the comparison nor scrubbing the replay changes the recorded event sent for review.

The exercise illustrates how much stopping distance changes with speed. This simplified model cannot determine a safe driving speed, test real reflexes or give road advice.

## How it works

- React handles menus and touch controls. Three.js renders the road, procedurally drawn truck, highway signs, fog and lights. Audio uses the Web Audio API. Fonts are bundled locally.
- The driver's browser runs the simulation at a fixed step. The WebSocket relay sends about five snapshots per second. The passenger can send one of four warnings. Neither device needs a live video stream.
- The relay uses [AWS open-source Cedar](docs/aws.md) to check who can test the radio, publish a drive, warn the driver or send a comparison. It runs locally for every multiplayer game.
- The [AWS reviewer](docs/aws.md) is optional. It takes three numeric fields, recalculates the result and can request a coaching choice from Bedrock. Local feedback works even when the service times out. The browser never needs cloud credentials.
- The current relay and optional reviewer endpoint run in the Node process. Hosting only the static files in `dist/` supports the solo loop but leaves those routes unavailable. There is no public cloud deployment yet.

## Rehearse the demo

Follow the [two-screen walkthrough](docs/demo.md) or read the [Winter Hacks project summary](docs/submission.md). To reproduce the captioned film, install Playwright Chromium and FFmpeg with libx264 and AAC, then run `npm run demo:record` followed by `npm run demo:cut`. The scripts create `work/kohra-demo.mp4` locally with an original instrumental score. They use the real room relay and local Cedar engine. No upload or cloud credentials are needed.

## Verification

```sh
npm test
npm run build
npm run build:review
npx playwright install chromium
npm run test:browser
```

The Playwright suite launches its own loopback preview on port 4488. It covers solo controls, a stop and retry, two-player pairing, the practice call, a second chance, occupied rooms, a navigator leaving and rejoining, collision replay, hypothetical braking, the navigator starting a 3D replay, Cedar decisions, timeline controls, overlapping inputs, viewport rotation, sound controls and the local reviewer endpoint. Set `CHROMIUM_PATH` to use an existing Chromium executable.

[Build plan](docs/plan.md) · [AWS setup](docs/aws.md) · [Third-party licenses](public/THIRD_PARTY.txt)
