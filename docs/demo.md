# Rehearse the two-screen drive

**Would your brake press still have worked at the speed you were doing when your friend spoke up?**

Start `npm run play` on a trusted network. Host on a laptop and scan the QR with a phone. Keep the driver's browser in focus. A fresh room has two fog banks with a clearing in between.

![The driver receives an optional practice call from the navigator](radio.jpg)

## Two drives, one road

1. **Pair up.** When the phone shows **You're connected**, tap **Test “Slow down”**. The laptop shows **Practice call received**. This check is optional and never counts as an in-game warning.
2. **Drive once.** Start from the laptop. For the first attempt in our film the car holds 70 km/h, without a warning during the drive. Brake one second after the truck appears. The simulated collision happens at 47 km/h.
3. **Choose Second chance.** The road, fog and hidden truck stay in place. Both players start fresh. **New road** would randomize the stretch and clear the prior attempt.
4. **Watch the forecast.** Call **Bend right** in the first bank. At 70 km/h, the one-second estimate is 57.3 m. The first bank gives 68 m of visibility. As the windscreen clears, the phone receives a second forecast of 40 m and shows **17.3 m short**. Tap **Slow down**.

![Passing headlights on the far carriageway as the navigator calls the bend](traffic.jpg)

![The forecast changes to a shortfall while the windscreen clears](navigator.jpg)

5. **Respond.** Hold Space for about a second, release near 50 km/h, then tap Space when the truck appears. The live estimate uses rounded speed and an assumed delay. The replay uses the driver's unrounded speed and actual delay.
6. **Compare attempts.** Under **Both drives**, each car retains its own timing, including any missed brake. The clock starts when the truck appeared in each drive. The key call is the first slowdown request, or the first call if there was no slowdown request. The lead time runs from receipt on the driver's device to first sight, in simulation time. In the scripted film the warning leads by 12.2 s and both brake delays are 1.00 s. Human timing will vary.

![The driver's two recorded attempts and their separate brake delays](replay.jpg)

7. **Save drives.** Tap the download button on either device. The 1080 × 1350 PNG contains both attempts, even after a hypothetical speed adjustment. It omits the room code and stays on the device.
8. **Watch together.** Tap **Play on driver’s screen** on the phone to launch the 3D comparison. The driver can also tap **Watch in 3D**. To test a different entry speed with the latest brake delay, go back and select **What if**.
9. **Inspect the relay.** Return to the results and open **Cedar**. Find the warning, result and comparison for the second drive. On the phone, tap **Try to publish the driver's result**. The relay asks the policy engine and records a **Deny**. On the deployed stack that engine is [Amazon Verified Permissions](aws.md). Locally it is the Cedar WebAssembly engine with the same policies.
10. **Predict together.** Open **Stop or hit?** on both screens. Pick **Hit** on the phone. The driver sees that the navigator has chosen. Pick **Stop** on the laptop and watch the car approach the truck. Both screens now show both choices. The speed varies between runs, so either prediction can win. The reveal uses the delay shown in the question.
11. **Show the stack.** On the menu, open **Built on AWS** for the architecture. On a deployed stack the CloudWatch dashboard **Kohra** shows the round's sockets, relay invocations and DynamoDB writes.

![The navigator starts the windshield comparison on the driver's screen](split.jpg)

## Run the tests

Use Node.js 22.14 or newer. From the repository root, run the following commands.

```sh
npm ci
npx playwright install chromium
npm test
npm run build
npm run test:browser
```

The six browser tests use the production build and a local relay. Set `CHROMIUM_PATH` to use an installed Chromium instead. Optional [DynamoDB Local tests](../tests/dynamo.test.ts) use `KOHRA_DYNAMO_ENDPOINT`. See [AWS deployment checks](aws.md#deploy) to test a hosted game.

## Reproduce the 99-second film

With the dependencies and Chromium installed, add FFmpeg with libx264, AAC and the loudnorm filter.

```sh
npm run demo:record
npm run demo:cut
```

- **Record** builds the app and opens two Chromium clients through the local relay on port 4492. Playwright tests the radio, drives twice with keyboard inputs, calls the bend and the slowdown, saves the phone's PNG, starts the comparison by touch, tests the refusal in Cedar activity and plays a prediction on both screens. It checks both brake delays, both outcomes and the three policy names shown before the prediction. Browser clocks advance at 24 frames per simulated second. Allow several minutes. This produces the silent 1280 × 720 `work/kohra-rehearsal.mp4`, `work/timing.json`, `work/menu.jpg`, `work/cedar.png`, `work/architecture.png` and `work/kohra-two-drives.png`.
- **Cut** uses those files to render captions and an original instrumental score. The output is `work/kohra-demo.mp4`, a 1600 × 900 H.264/AAC film. Rerun this step alone to change captions or sound. The radio check starts at 0:11, the first approach at 0:16, the retry at 0:25, the windshield comparison at 0:58, the Cedar walkthrough at 1:05, the prediction at 1:17 and the exported image at 1:27. The cut checks each footage transition and saves a thumbnail at `work/kohra-cover.jpg`.

### Include Road trip in the film

After the Classic recording, run these commands to produce a separate extended cut.

```sh
npm run demo:trip
npm run demo:cut -- --trip
```

Two local browsers play the first leg and record highlights of the second on port 4495. Watch the phone call a closed lane, the driver choose the other sign and both devices reach 8/12. The 14-second clip lives at `work/kohra-trip.mp4`. The extended cut shows the hosted architecture, then the trip and a sample postcard from another run on the same route, DL44. The gameplay recording uses the local relay. It saves `work/kohra-road-trip.mp4` and `work/kohra-road-trip-cover.jpg`.

To reproduce the [postcard](postcard.png), choose **Road trip** in a linked room and enter **DL44**. Complete three legs and use **Save postcard**. The browser test can save the example to `work/kohra-DL44.png` with `KOHRA_STILLS=1 npm run test:browser -- tests/browser/trip.spec.ts` after a build.

### Record the deployed stack

```sh
export KOHRA_URL=$(node -p "require('./.build/outputs.json').SiteUrl")
npm run demo:record          # two clients through the deployed relay
node scripts/aws-proof.mjs   # saves real AWS CLI answers to work/aws-proof.json
npm run demo:cut
```

When Classic is recorded on AWS, the cut shows the hosted Cedar decision and architecture. A Bedrock caption appears if the model wrote a line. The **Live on AWS** card uses the saved CLI answers. The optional Road trip segment always uses the local relay.

The scripts replace those local outputs. Git ignores `work/` and intermediate files in `.build/film/`. A local recording uses the local Cedar engine and offline reviewer, and makes no AWS calls. No footage is uploaded either way.
