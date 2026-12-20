# Kohra · One driver, one second, two endings

[Play the game](https://prbouph2g0.execute-api.ap-south-1.amazonaws.com) · [Source code](https://github.com/Akshats-git/kohra)

## The winter problem

Two students are driving home to Delhi after exams. The fog lifts and the road looks clear. The passenger’s phone shows another fog bank ahead. Can a warning change the outcome before either friend sees the truck?

## What we built

Kohra is a two-player browser game. One player drives on a laptop. The other scans a QR code and gets a map, a visibility forecast and a radio on their phone.

In our recorded game, the driver brakes one second after seeing the truck on both attempts. At 70 km/h the car hits the truck at 47 km/h. On the second attempt, the passenger calls for a slowdown. The driver enters the fog at about 50 km/h and stops **7.1 metres clear**. A synchronized replay lets both players see the difference. The game uses simplified physics and gives no real-world speed advice.

In Road trip, the driver sees two signs and only the navigator knows which lane to take or avoid. Friends swap seats between legs and try for six correct calls and three safe stops on the way to Delhi.

## Where AWS fits

The demo shows AWS open-source Cedar enforcing roles on the local relay. The phone can warn the driver and start a replay. When it tries to publish the driver’s result, Cedar [denies the action](cedar.png) and shows both players why.

The [Mumbai deployment](aws.md) runs those policies in Lambda. API Gateway WebSockets carry the calls, DynamoDB manages seats and daily scores, and a private S3 bucket holds the game files. A second Lambda checks the stopping calculation. Optional Amazon Bedrock coaching cannot change the outcome.

## Credits

OpenAI Codex and Anthropic Claude Code assisted with research, implementation, testing, infrastructure and demo editing. We used React, TypeScript, Vite, Three.js, ws, Cedar, the AWS SDK for JavaScript, Lucide, qrcode.react, Fontsource, Playwright and FFmpeg. See [dependencies](../package.json) and [licences](../public/THIRD_PARTY.txt).
