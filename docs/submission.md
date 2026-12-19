# Kohra · One driver, one second, two endings

Two students are driving back to Delhi after exams. The fog lifts. On the passenger's phone, a warning appears for a denser patch ahead. Will they speak up while the road still looks clear?

India recorded **34,262 crashes and 14,583 deaths in foggy or misty conditions** in 2022. [MoRTH, Road Accidents in India 2022, table 3.8](https://morth.nic.in/sites/default/files/RA_2022_30_Oct.pdf?ref=dataforindia.com#page=70). We wanted two friends to experience how much of a stop is decided before an obstacle comes into view.

## Play together

One friend drives a 3D stretch of NH 44 on a laptop. The other scans a QR code and gets the bend and a changing visibility forecast on a phone. Neither sees the stopped truck in advance. For a one-second delay at 70 km/h, the forecast changes from **10.7 m clear** to **17.3 m short** as the first fog bank clears.

In the scripted demo, the first drive ends in a 47 km/h impact. On the same road the navigator calls *Slow down* 12.2 simulated seconds before the truck appears. The driver slows to about 50 km/h and stops **7.1 m clear**. We deliberately held the brake delay at 1.00 s both times.

The phone starts a split-screen replay synchronized at first sight. Then **Stop or hit?** gives both friends the same close call at a surprise speed. Each locks in a prediction before seeing the other's choice. The game animates the result and shows where the available road went. Each friend can save their two recorded attempts locally. The game uses a simplified braking model and gives no real-world speed advice.

For a longer game, choose **Road trip**. The driver sees two signs. Only the phone knows which one to take or avoid. Trade seats after each leg and try to reach Delhi with six correct calls and three safe stops. A postcard lets another pair play the same route.

## Where AWS fits

AWS open-source **Cedar** decides who can act in a room. In the film the local WebSocket relay accepts the navigator's early warning and shared replay. When the same phone tries to publish the driver's result, Cedar refuses. Both players see the decision. Cedar also limits predictions to seated players after a drive.

The [optional AWS stack](aws.md) uses API Gateway, Lambda, DynamoDB and Amazon Verified Permissions with the same policies. The film runs locally. The replay works without a cloud account.

## Tools and credits

OpenAI Codex and Anthropic Claude Code assisted with research, implementation, testing, infrastructure and demo editing. We used React, TypeScript, Vite, Three.js, ws, Cedar, the AWS SDK for JavaScript, Lucide, qrcode.react, Fontsource, Playwright and FFmpeg. See [dependencies](../package.json) and [licences](../public/THIRD_PARTY.txt).
