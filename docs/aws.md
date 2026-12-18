# Optional AWS replay review

The local game requires no cloud resources. The template defines a private Lambda function and a seven-day log group. The game server can invoke the function after a drive. This is independent of the local WebSocket relay. The template does not expose a public Lambda URL.

## Build and test without AWS

Run `npm run build:review`. This bundles the handler and its AWS SDK dependencies into `.build/review/index.cjs`. Try the following from the project root.

```sh
node -e "require('./.build/review/index.cjs').handler({speed:70/3.6,visibility:40,reaction:1}).then(console.log)"
```

Expect the lesson `entry`. This exercise runs the handler on your computer. The AWS deployment and a live model call are separate checks.

## Cloud setup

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
