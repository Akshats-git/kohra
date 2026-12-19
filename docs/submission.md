# Kohra · One driver, one second, two endings

## The problem

Every winter, fog turns North India's highways into a guessing game. In 2022 fog and mist were linked to **34,262 crashes and 14,583 deaths** in India ([MoRTH via PTI](https://deccanherald.com/india/fog-ahead-experts-say-refrain-from-speeding-use-blinkers-be-attentive-2834194)). Drivers know they should slow down, but it's hard to feel why: in the game's braking model, a one-second reaction plus braking from 70 km/h needs about 57 m of road, and dense fog may show you 40.

## What we built

Kohra is a two-player browser game set on NH 44 into Delhi:

- **The driver** steers a 3D, fog-lit highway on a laptop.
- **The navigator** joins by scanning a QR code with any phone. They see the fog bank ahead and a live estimate ("17.3 m short"), and can radio *Slow down* before the truck is visible.
- **After the drive**, both screens replay the run beside the same brake delay at a different speed, or beside their previous attempt on the same road. One car stops, one crashes.

In our film, the first attempt hits the truck at 47 km/h. On the second, the navigator calls early and the same one-second brake stops 7.1 m clear.

## Where AWS fits

**Play it:** *(CloudFront URL)*

One CloudFormation template deploys it to `ap-south-1`:

- **CloudFront + S3** serve the game.
- **API Gateway WebSockets → Lambda** run each room, with rooms and seats in **DynamoDB**. Conditional writes keep one navigator per room and stop late frames from overwriting newer ones.
- **Amazon Verified Permissions** evaluates four Cedar policies on every action, by seat and phase. In the demo the phone tries to publish the driver's result and the policy store **denies** it. The refusal shows up in both players' room logs.
- **Lambda + Amazon Bedrock (Nova Micro)** write a one-line co-driver debrief. The physics and the lesson are computed in code, and any number the model writes must match them.
- **CloudWatch** has a dashboard and logs for both functions.

The same relay code runs offline with in-memory rooms and the Cedar WebAssembly engine, so the game also works on a LAN with no account.

## Build quality

- 40 unit tests and 4 Playwright journeys.
- The relay scenarios also run against DynamoDB Local.
- A cloud smoke test plays a full round through the deployed stack.
- The demo film is recorded from two real browser clients, frame by frame. Nothing is mocked or composited into the UI.

## AI coding tools

OpenAI Codex and Anthropic Claude Code assisted with research, implementation, tests, infrastructure and demo editing.

## Credits

React, TypeScript, Vite, Three.js, ws, Cedar, the AWS SDK for JavaScript, Lucide, qrcode.react, Fontsource, Playwright and FFmpeg. See [package.json](../package.json) and [public/THIRD_PARTY.txt](../public/THIRD_PARTY.txt). The game is a simplified model and gives no real-world speed advice.
