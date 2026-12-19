# Rehearse the two-screen drive

**Would your brake press still have worked at the speed you were doing when your friend spoke up?**

Start `npm run play` on a trusted network. Host on a laptop and scan the QR with a phone. Keep the driver's browser in focus. A fresh room starts with 40 m of dense fog ahead.

![The driver receives an optional practice call from the navigator](radio.jpg)

## Two drives, one road

1. **Pair up.** When the phone shows **You're connected**, tap **Test “Slow down”**. The laptop shows **Practice call received**. This check is optional and never counts as an in-game warning.
2. **Drive once.** Start from the laptop. For the first attempt in our film the car holds 70 km/h, without a warning during the drive. Brake one second after the truck appears. The simulated collision happens at 47 km/h.
3. **Choose Second chance.** The road, fog and hidden truck stay in place. Both players start fresh. **New road** would randomize the stretch and clear the prior attempt.
4. **Make a call.** This time, the navigator sees 120 m of road now and 40 m ahead. With a one-second brake delay, stopping from 70 km/h takes 57.3 m in the game. Tap **Slow down** after the countdown.

![The phone updates its forecast as the driver responds](navigator.jpg)

5. **Respond.** Hold Space for about a second, release near 50 km/h, then tap Space when the truck appears. The live estimate uses rounded speed and an assumed delay. The replay uses the driver's unrounded speed and actual delay.
6. **Compare attempts.** Under **Both drives**, each car retains its own timing, including any missed brake. The clock starts when the truck appeared in each drive. Human timing will vary. In our scripted film both delays are exactly one second.

![The driver's two recorded attempts and their separate brake delays](replay.jpg)

7. **Watch together.** Tap **Play on driver’s screen** on the phone to launch the 3D comparison. The driver can also tap **Watch in 3D**. To test a different entry speed with the latest brake delay, go back and select **What if**.
8. **Inspect the relay.** Return to the results and open **Cedar**. Find the warning, result and comparison for the second drive. These are actual decisions by the [local AWS open-source engine](aws.md).

![The navigator starts the windshield comparison on the driver's screen](split.jpg)

## Reproduce the 85-second film

From the project root, install dependencies with `npm ci`. Install FFmpeg with libx264, AAC and the loudnorm filter. Run `npx playwright install chromium` or set `CHROMIUM_PATH` to an existing Chromium executable.

```sh
npm run demo:record
npm run demo:cut
```

- **Record** builds the app and opens two Chromium clients through the local relay on port 4492. Playwright tests the radio, drives twice with keyboard inputs, sends an early warning during the retry, starts the comparison by touch and opens Cedar activity. It checks both brake delays, both outcomes and all three policy names shown for the retry. Browser clocks advance at 24 frames per simulated second. Allow several minutes. This produces the silent 1280 × 720 `work/kohra-rehearsal.mp4`, `work/timing.json`, `work/menu.jpg` and `work/cedar.png`.
- **Cut** uses those files to render captions and an original instrumental score. The output is `work/kohra-demo.mp4`, a 1600 × 900 H.264/AAC film. Rerun this step alone to change captions or sound. The radio check starts at 0:11, the first approach at 0:16, the retry at 0:25, the windshield comparison at 1:00 and the Cedar walkthrough at 1:07.

The scripts replace those local outputs. Git ignores `work/` and intermediate files in `.build/film/`. The recording uses the local Cedar engine and offline reviewer. No footage is uploaded and no AWS cloud calls are made.
