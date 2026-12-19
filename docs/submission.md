# Kohra · One driver, one second, two endings

Two friends are heading back to Delhi after exams. Winter fog hides a stationary truck. If they hit it, did the driver react too late, or was the car already going too fast?

Kohra is a two-player browser game. The driver steers and brakes on a 3D highway. A friend joins by phone, sees the next fog bank and compares the visible road with a stopping estimate. Neither player knows where the truck is.

In our scripted run, the navigator calls **Slow down** at 70 km/h. The driver slows to about 50 km/h and brakes one second after seeing the truck. They stop **7.1 m clear**. From the phone, the navigator replays that same second at the earlier speed. The second car hits at **47 km/h**. Both windshields share a clock. The simplified physics illustrate one decision in the game and give no real-world speed advice.

The local WebSocket server uses **AWS open-source Cedar** to decide who can act and when. Only the driver can publish a result. The navigator can warn before the truck appears and start a comparison after the drive. Both players can inspect the policy decisions.

**AI coding tools** — OpenAI Codex assisted with research, implementation, tests and demo editing.

**Credits** — React, TypeScript, Vite, Three.js, ws, Cedar, Lucide, qrcode.react, Fontsource, Playwright and FFmpeg. See [dependencies](../package.json) and [bundled licenses](../public/THIRD_PARTY.txt).
