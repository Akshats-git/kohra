# Rehearse the two-screen drive

**Open with a question.** “Can my passenger change the outcome before either of us sees the truck?”

Start `npm run play` on a trusted network. Host on a laptop and scan the QR with a phone. Frame both screens and keep the driver's browser in focus. Start a fresh room to get the first stretch with 40 m of dense fog. **Drive again** randomizes the road.

![A passenger warns the driver as the stopping estimate drops](navigator.jpg)

## One take

1. **Navigator** — Point out the difference between 120 m visible now and 40 m ahead. The estimate assumes a one-second brake delay. At 70 km/h the car would need 57.3 m. As soon as the countdown finishes, tap **Slow down**.
2. **Driver** — Hold Space for about a second. Release near 50 km/h to cruise. The navigator's estimate changes from a shortfall to about 7 m clear. Call out what changed before the truck appeared.
3. **Driver** — When the truck appears, tap Space. Let the car come to rest or collide. The game locks the brake input for that last stretch.
4. **Both** — Read the actual result. Pause both cars in the replay and drag the time slider to the brake marks. Point out how far each car travelled before braking. The second lane uses the speed when the first call arrived. Compare the two outcomes with the same recorded delay.
5. **Driver** — If both outcomes match, drag **What if** to explore the boundary. If you missed the brake, use the labelled one-second comparison and explain which input changed.

The live estimate uses the displayed whole-number speed. The replay uses the driver's unrounded speed and measured delay, so its margin can differ. Keep the discussion within the game model.

![Both players compare the actual stop with an impact at the earlier speed](replay.jpg)

In this rehearsal, the first call reached the driver at 70 km/h. The driver slowed to about 50 km/h before the truck appeared and braked one second later. The car stopped 7.1 m clear. Replaying the same delay at 70 km/h produced a simulated impact at 47 km/h.

## Recording a local backup

Run `npx playwright install chromium` once or set `CHROMIUM_PATH` to an existing Chromium executable. Install FFmpeg with libx264, then run `npm run demo:record`. The script uses port 4492 on loopback. It records two Chromium sessions in the same room, sends a navigator call, brakes through keyboard input, and checks both outcomes before encoding. The browser clocks step at 24 frames per simulated second. Rendering can take several minutes.

The result is a silent 1280 × 720 MP4 at `work/kohra-rehearsal.mp4`. Each run replaces that file. The folder is ignored by Git. The scripted rehearsal uses the local review and makes no AWS requests.

## Showing AWS

For a live cloud demonstration, follow the [private reviewer setup](aws.md) separately. Show the driver's actual reviewer label and the matching invocation in Lambda metrics. **Debrief** means the local fallback ran. Show only the speed, visible distance and reaction delay from the request. Keep account identifiers and credentials out of the frame.
