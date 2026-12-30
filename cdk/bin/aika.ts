import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import { AikaStack } from "../lib/aika-stack.ts";

const app = new cdk.App();

const certificateArn = app.node.tryGetContext("certificateArn");
if (!certificateArn) {
  throw new Error(
    [
      'Missing required context "certificateArn": the ARN of the issued ACM',
      "certificate covering the site domain (aika.viest.in is covered by the",
      "existing *.viest.in wildcard certificate). CloudFront only accepts ACM",
      "certificates from us-east-1.",
      "",
      "List your certificates:",
      "  aws acm list-certificates --region us-east-1",
      "",
      "Then deploy with:",
      "  cdk deploy -c certificateArn=<ARN>",
      'or put "certificateArn": "<ARN>" into the context block of cdk.json.',
    ].join("\n"),
  );
}

// The Vite production build (repo dist/) is uploaded on every deploy by
// BucketDeployment, so build it before synthesizing: npm run build.
const sitePath = path.join(import.meta.dirname, "..", "..", "dist");

new AikaStack(app, "AikaStack", {
  // The stack runs in eu-north-1 (same region as the FiboVahti bucket). The
  // certificate stays in us-east-1, which is all CloudFront requires of it.
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "eu-north-1" },
  domainName: app.node.tryGetContext("domain") ?? "aika.viest.in",
  certificateArn,
  sitePath,
  // The zone is hosted in Route 53 in this account (cdk.json), so the alias
  // records are created automatically. Override with -c zone=<name>.
  zoneName: app.node.tryGetContext("zone"),
});

app.synth();
