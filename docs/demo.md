# Rehearse the two-screen drive

**Would your brake press still have worked at the speed you were doing when your friend spoke up?**

Start `npm run play` on a trusted network. Host on a laptop and scan the QR with a phone. Keep the driver's browser in focus. A fresh room starts with 40 m of dense fog ahead. **Drive again** randomizes the road.

![The phone updates its forecast as the driver responds to a warning](navigator.jpg)

## One take

1. **Navigator** — Point out the difference between 120 m visible now and 40 m in the fog ahead. With a one-second brake delay, stopping from 70 km/h takes 57.3 m in the game. Once the countdown ends, tap **Slow down**.
2. **Driver** — Hold Space for about a second. Release near 50 km/h to cruise. Watch the navigator's estimate change from a shortfall to about 7 m clear.
3. **Driver** — When the truck appears, tap Space. Let the car come to rest or collide. The game locks the brake input for that last stretch.
4. **Both** — Read the result. Scrub the replay to the brake marks and compare how far each car travelled before braking. If the speed changed after the first warning, the second lane starts at the earlier speed.
5. **Navigator** — Tap **Play on driver’s screen** to show both windshields. If both outcomes match, change **What if** and try again. If you missed the brake, use the labelled one-second comparison and explain which input changed. In solo play, choose **Watch in 3D**.
6. **Driver** — Use the back arrow, then open **Cedar**. Find the warning, result and comparison. These are actual decisions by the [AWS open-source policy engine](aws.md) in the relay. The activity log keeps the five most recent approvals for these actions.

![The recorded stop and a simulated impact using the earlier speed](replay.jpg)

The live estimate uses whole-number speed and assumes a one-second delay. The replay uses the driver's unrounded speed and measured delay. In this rehearsal, the call arrived at 70 km/h. The driver slowed to about 50 km/h before the truck appeared and braked one second later. The car stopped 7.1 m clear. Replaying that delay at 70 km/h produced a simulated impact at 47 km/h.

![The navigator starts the windshield comparison on the driver's screen](split.jpg)

## Reproduce the 71-second film

From the project root, install dependencies with `npm ci`. Install FFmpeg with libx264, AAC and the loudnorm filter. Run `npx playwright install chromium` or set `CHROMIUM_PATH` to an existing Chromium executable.

```sh
npm run demo:record
npm run demo:cut
```

- **Record** builds the app and opens two Chromium clients through the local relay on port 4492. Playwright sends a real warning, uses keyboard inputs to drive, starts the comparison by touch and opens Cedar activity. It checks the brake delay, outcomes and all three policy names. Browser clocks advance at 24 frames per simulated second. Allow several minutes. This produces the silent 1280 × 720 `work/kohra-rehearsal.mp4`, `work/timing.json`, `work/menu.jpg` and `work/cedar.png`.
- **Cut** uses those files to render captions and an original instrumental score. The output is `work/kohra-demo.mp4`, a 1600 × 900 H.264/AAC film. Rerun this step alone to change captions or sound. The game footage starts at 0:11, the windshield comparison at 0:46 and the Cedar walkthrough at 0:53.

The scripts replace those local outputs. Git ignores `work/` and intermediate files in `.build/film/`. The recording uses the local Cedar engine and offline reviewer. No footage is uploaded and no AWS cloud calls are made.
