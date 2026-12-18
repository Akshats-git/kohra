# Kohra

One drives. One guides. On the way back to Delhi, visibility drops and a truck comes into view. Could the same driver have stopped with the same reaction time at a different speed?

![Kohra's night highway and game menu](docs/night-drive.jpg)

## Play

You'll need Node.js 22.14 or newer and a WebGL 2 browser for the driver. Run `npm ci` once after cloning.

- **Solo** — Run `npm run dev`, open the printed address and choose **Drive solo**.
- **Two devices** — Connect to the same trusted Wi-Fi. Run `npm run play`. Open the printed network address on the driver device and select **Host a drive**. Scan its QR on the other device. You can also open the network address there and choose **Join room** with the six-digit code. Start from the driver's screen.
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

## What the replay means

The two lanes show the actual run and an adjustable comparison. Both use the same visible distance, brake delay and constant braking of 5 m/s². The game tracks delay in simulation time. It assumes a level road and constant speed during the response. If you never braked, both cars coast. Try changing speed and replaying after a run where you did brake.

The exercise illustrates how much stopping distance changes with speed. This simplified model cannot determine a safe driving speed, test real reflexes or give road advice.

## How it works

- React handles menus and touch controls. Three.js renders the road, procedurally drawn truck, highway signs, fog and lights. Audio uses the Web Audio API. Fonts are bundled locally.
- The driver's browser runs the simulation at a fixed step. The WebSocket relay sends about five snapshots per second. The passenger can send one of four warnings. Neither device needs a live video stream.
- The [AWS reviewer](docs/aws.md) is optional. It takes three numeric fields, recalculates the result and can request a coaching choice from Bedrock. Local feedback works even when the service times out. The browser never needs cloud credentials.
- The current relay and optional reviewer endpoint run in the Node process. Hosting only the static files in `dist/` supports the solo loop but leaves those routes unavailable. There is no public cloud deployment yet.

## Verification

```sh
npm test
npm run build
npm run build:review
npx playwright install chromium
npm run test:browser
```

The Playwright suite launches its own loopback preview on port 4488. It covers solo controls, a stop and retry, two-player pairing, occupied rooms, a navigator leaving and rejoining, collision replay and the local reviewer endpoint. Set `CHROMIUM_PATH` to use an existing Chromium executable.

[Build plan](docs/plan.md) · [AWS setup](docs/aws.md) · [Third-party licenses](public/THIRD_PARTY.txt)
