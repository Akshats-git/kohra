# Kohra · One driver, one second, two endings

Two friends are heading back to Delhi after exams. Winter fog hides a stationary truck. If they hit it, did the driver react too late, or was the car already going too fast?

Kohra is a two-player browser game. The driver steers and brakes on a 3D highway. A friend joins by phone, sees the next fog bank and compares the visible road with a stopping estimate. Neither player knows where the truck is.

On our first scripted drive, the car approaches at 70 km/h and hits the truck at **47 km/h**. The pair choose **Second chance**. This time the navigator calls **Slow down** and the driver slows to about 50 km/h before seeing the truck. They stop **7.1 m clear**. The navigator starts a 3D replay of both attempts on the driver's screen. Each brake press came one second after the truck appeared. Players can also experiment with another speed while keeping their own brake timing. This is a simplified game with no real-world speed recommendations.

The local WebSocket server uses **AWS open-source Cedar** to decide who can act and when. Only the driver can publish a result. The navigator can warn before the truck appears and start a comparison after the drive. Both players can inspect the policy decisions.

**AI coding tools** — OpenAI Codex assisted with research, implementation, tests and demo editing.

**Credits** — React, TypeScript, Vite, Three.js, ws, Cedar, Lucide, qrcode.react, Fontsource, Playwright and FFmpeg. See [dependencies](../package.json) and [bundled licenses](../public/THIRD_PARTY.txt).
