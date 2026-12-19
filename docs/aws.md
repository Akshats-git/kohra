# AWS in Kohra

## Cedar in every multiplayer room

The Node relay runs [Cedar](https://aws.amazon.com/blogs/opensource/using-open-source-cedar-to-write-and-enforce-custom-authorization-policies/) locally through the official [WebAssembly package](https://github.com/cedar-policy/cedar/tree/main/cedar-wasm) (Apache-2.0). This AWS open-source component runs without an account. It ships with the server and stays out of the browser bundles. The [Winter Hacks brief](https://www.wemakedevs.org/aws/winter) includes Cedar among its local AWS options.

The relay assigns each connection its own identity and maps it to one seat. On a message it passes the sender, room membership, requested action and last accepted drive state to [four policies](../server/permissions.ts).

| Policy | Person | Allowed action |
| --- | --- | --- |
| `radio-check` | Current navigator | Test the radio in the lobby before the countdown |
| `driver-telemetry` | Driver | Publish the drive state and final encounter |
| `early-warning` | Current navigator | Send a warning during the approach, before sight |
| `post-drive-comparison` | Current navigator | Send a comparison after a result |

The server lets each navigator send one practice call. Practice calls stay out of the driving history. The server checks payloads separately and keeps at most five recent approved warnings, results and comparisons in the room. A replacement navigator gets a new identity. The driver also checks incoming warnings because the browser can see the truck before the next network snapshot. Cedar controls the seats within a room. Access to the six-digit code still matters, and the local relay is for trusted networks.

On a second chance, the host sends the previous encounter only with the new result. A navigator can request **Both drives** or supply a **What if** speed and an optional brake assumption. Only the driver's records supply the actual drive inputs. The optional reviewer receives just the latest encounter.

After a multiplayer round, have the navigator select **Play on driver’s screen**. Return to the results and select **Cedar**. The panel shows the engine version, allowed actions and policy names for this round. The count excludes routine driving snapshots. Run `node --import tsx tests/permissions.test.ts` for allowed and denied cases using the real Cedar engine.

## Optional AWS replay review

The local game requires no cloud resources. The template defines a private Lambda function and a seven-day log group. The game server can invoke the function after a drive. This is independent of the local WebSocket relay. The template does not expose a public Lambda URL.

### Build and test without a cloud account

Run `npm run build:review`. This bundles the handler and its AWS SDK dependencies into `.build/review/index.cjs`. Try the following from the project root.

```sh
node -e "require('./.build/review/index.cjs').handler({speed:70/3.6,visibility:40,reaction:1}).then(console.log)"
```

Expect the lesson `entry`. This exercise runs the handler on your computer. The AWS deployment and a live model call are separate checks.

### Cloud setup

Deploy only to an account you intend to use for the demo. This creates billable resources and an IAM execution role. Verify the account, budget and region first. Use the AWS SAM CLI with the packaged code and review the change set before confirming.

```sh
aws sts get-caller-identity --profile kohra --region ap-south-1 --query Account
npm run build:review
sam deploy --template-file template.yaml --stack-name kohra-review \
  --region ap-south-1 --profile kohra --capabilities CAPABILITY_IAM \
  --resolve-s3 --confirm-changeset
```

Leave `CoachModel` blank to use only Lambda. For model selection, set `CoachModel` to an available regional Amazon model ID that supports [Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html). The template grants model access only to that foundation model. Cross-region inference profiles would need separate configuration.

Copy the output named `ReviewArn` into the server process environment. Choose a value from your own deployment. The profile needs permission for `lambda:InvokeFunction` on this ARN.

```sh
KOHRA_REVIEW_ARN='replace-with-output-arn' npm run play
```

When an encounter ends, verify the reviewer label and the invocation in Lambda metrics. The host forwards speed in m/s, visibility in metres and reaction delay in seconds or null. Only ambiguous cases with two applicable lessons can call the model. For example, try 19 m/s, 42 m and a 1 s delay in a private Lambda test. The model selects a lesson and has no authority to edit physics. An invalid choice or timeout keeps the deterministic result. Only a valid model answer gets the Bedrock label.

The local server stops requesting Lambda after 100 attempts per process. This resets on restart. The limit covers this process only and is not a billing cap. Leave the environment variable unset for offline play. For cleanup of a stack you deployed, run `sam delete --stack-name kohra-review --region ap-south-1 --profile kohra` and review the prompts. Check for remaining deployment artifacts in the SAM-managed bucket.
