# Kohra • Build plan

## A single moment

It's December. Two friends are driving back to Delhi after the semester ends. The friend in the passenger seat sees a fog warning before the driver does. They have a few seconds to decide how to approach the next bend. A truck stopped in their lane comes into view.

The question after the round is “Did I brake too late, or was I already going too fast?” Compare the player's run with the same brake input at a different entry speed. This is a simplified game about visibility. No speed in the game is a recommendation for a real road.

## What the player does

1. Start solo in one tap or host a room and share a QR code. Both friends use a browser. The host controls the car. A second device joins as navigator. They can speak to each other in the room.
2. A short countdown starts a single stretch of highway. The driver can steer, accelerate and brake. The car holds its set speed when released. Let a driver slow down before the danger appears. Give feedback for leaving the lane. Never award points for speed.
3. The navigator sees an advance view of the bend and the current forecast. A second forecast arrives as the first fog bank starts to lift. They can send a small number of clear warnings. Neither player gets a magic tracker for stationary obstacles. Missing a warning should never force a collision.
4. At the first visible frame of the truck, capture the speed, visible distance and clock. In this final straight, start full braking on the first brake press. Freeze throttle and lane changes to isolate this decision. Stop or collide. Handle an already held brake and no input explicitly.
5. Show both cars from above or through two windshields on a shared timeline. Reuse the recorded reaction time, visibility and deceleration. Vary only approach speed. Let the navigator start that comparison on the driver's screen. Show metres clear or simulated impact speed. If the player never braked, explain that explicitly. A hypothetical brake must be labelled. Let them choose a second chance on the same road, comparing both recorded attempts at first sight, or a fresh route. Keep only the previous result for a retry. Let either device save both recorded drives as one PNG, independent of the speed slider.

6. Offer one optional prediction after each result, solo or paired. Pick a speed close to the stopping boundary that differs from the recorded approaches and the initial speed experiment. The first guess stays hidden from the other seat until both commit. Animate the result using the same stopping equation. Leave retry available without waiting for the other player.

## Road trip

Give friends a reason to keep talking between fog banks. The navigator sees the symbol to take or avoid. The driver sees the two lanes. Each gate accepts a new choice until 30 metres before the gantry, leaving room for the assisted lane change. Each leg ends with the same braking model as Classic. Across a trip the pair meet a truck, a school bus and roadworks once each.

Keep the room best local and compare anonymous finishes on the same route and Delhi date. Award one point per correct gate and two per safe stop. Each intermission prompts a physical seat swap, so each device keeps its connection and permissions. Completing all three legs reveals a route code for another pair to try. Offer a rematch or shuffle, and let either player challenge friends by sharing a route and target.

## Engineering decisions

- Use Vite, React and TypeScript for the menus, controls and room state. Keep rendering and physics outside React's render cycle. Build an original Indian highway in Three.js with procedural road paint, guardrails, reflectors, signage, lamp haze and truck lights. No remote models on the critical path. The opposite carriageway has two procedural vehicles. Headlights, reflections and the passing sound use the simulation clock. Keep them out of the final braking segment.
- Use a fixed-step approach and an analytical stopping model. Metres, seconds and metres per second internally. The toy model assumes constant approach speed during the delay, then 5 m/s² braking on a level road. A general rigid-body engine would make this comparison more difficult to reproduce. Cap long frame gaps, release stuck keys and pause when hidden.
- The driver owns the simulation clock. Run both scenes from one route description. Send small snapshots to the navigator at about 5 Hz, never one request per frame. The relay enforces roles, limits message size and deletes empty rooms. Recreate a room after host loss. A disconnected navigator can be replaced.
- Use a local WebSocket relay and AWS open-source Cedar to authorize actions by seat and phase. Surface the policies behind warnings, results and shared comparisons in the room. On AWS, use API Gateway WebSockets with the game origin, the same policies in Lambda and conditional writes in DynamoDB. Never put a privileged key in the browser or source tree.
- Calculate the crash result in code. Build an AWS Lambda replay reviewer that checks the event and can use Amazon Bedrock to pick a coaching point. Keep a deterministic explanation available offline. Avoid sending names, recordings or a stream of frames. Treat all generated output as optional. Sound must be easy to mute.
- Keep AWS provisioning separate from local development. Use the kohra profile only and check the target account before deployment. Start small, restrict usage and verify costs. Do not make the repo public as part of a build.

## Milestones and exit tests

| Stage | Working evidence |
| --- | --- |
| 1. Driving model | Unit tests for braking before sight, immediate and late input, missing input, exact stopping boundary, a slower comparison, and deterministic updates. |
| 2. Solo loop | Desktop and touch layouts. Start from menu, see the fog change, stop or hit the truck, replay and retry. A player who stops early can move again. |
| 3. Co-op | Host and join in separate browsers. Verify one-way controls, navigator callouts, both outcomes, invalid room, third player, disconnect and rejoin. |
| 4. AWS | Verify Cedar permits and denials, including replacing the navigator, then check the room's policy log. Test replay validation and coaching fallback locally. Verify HTTPS delivery, real WebSocket rounds, daily rankings, the deployed reviewer, logs and fallback behavior. |
| 5. Device checks | Test on a phone and laptop, disable sound, rotate, interrupt a round and try a weak connection. Check frame pacing, actual first visible frame and pointer release. |
| 6. Road trip | Play three legs with two browsers. Match both tickets, swap seats, download the same postcard, rematch, replace a disconnected phone and open a shared challenge in a new room. |
| 7. Film and submit | Capture two clients, a warning, a stop, the alternate impact and Cedar decisions from the room. Keep artifacts private until release is authorized. Verify signed-out links before submission. |

## Rehearsal

Open with one driver and two outcomes. Show a radio check, an initial collision, and a second chance with a passenger's warning. Line up the two recorded attempts at first sight. Show Cedar allowing the warnings, result and replay, then refusing the navigator’s attempt to publish a result. Let viewers make a prediction before revealing both choices. Show the saved comparison. Close with the stopping margin and impact speed. Keep the recording below three minutes.

Observe a few volunteer pairs playing without instructions. Ask who controls what, when they chose to slow down and what the replay held constant. Record attempts and misunderstandings. A faster second run is not evidence of real-world safety. Cut extra maps, vehicle selection, leaderboards and generated narration before sacrificing a reliable round.

[Event](https://www.wemakedevs.org/aws/winter) · [Rules](https://www.wemakedevs.org/aws/winter/rules) · [Visibility guidance, rule 235](https://www.gov.uk/guidance/the-highway-code/driving-in-adverse-weather-conditions-226-to-237#rule235)
