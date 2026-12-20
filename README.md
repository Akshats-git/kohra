# Kohra

The fog lifts on the road to Delhi. The driver sees a clear stretch of highway. Only the passenger’s phone shows the denser fog ahead. How early will they call for a slowdown?

**[Play Kohra](https://prbouph2g0.execute-api.ap-south-1.amazonaws.com)** · [How to play](docs/play.md) · [Winter Hacks write-up](docs/submission.md)

![The driver picks a lane on the laptop while the navigator sees the matching instruction on a phone](docs/road-trip.jpg)

## Play together

Choose **Host a drive** on a laptop and scan the QR code with a phone. Playing alone? Choose **Drive solo**.

- **Classic** — Drive the same road twice and replay both attempts side by side. See how much difference one warning made.
- **Road trip** — Call out signs, swap seats between legs and try for 12/12 on the way to Delhi.

## Run locally

Use Node.js 22.14 or newer and a WebGL 2 browser on the driver’s device.

```sh
npm ci
npm run play
```

Open the network URL on the laptop. Keep both devices on the same trusted Wi-Fi. No AWS account is required.

## How it works

React and Three.js run the game in the browser. On AWS, API Gateway WebSockets connect both players, Lambda checks each action with Cedar, and DynamoDB stores rooms and daily scores.

[AWS architecture](docs/aws.md) · [Tests and demo recording](docs/demo.md) · [Third-party licences](public/THIRD_PARTY.txt)
