import * as fs from "node:fs";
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
if (!fs.existsSync(path.join(sitePath, "index.html"))) {
  throw new Error(
    `Missing production build at ${sitePath}/index.html. Run "npm run build" from the repository root before synthesizing.`,
  );
}

const createOidcRaw = app.node.tryGetContext("createGitHubOidcProvider");
const createGitHubOidcProvider =
  createOidcRaw === true || createOidcRaw === "true";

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
  // Least-privilege GitHub Actions OIDC deploy role scoped to the production
  // GitHub Environment. Pass -c createGitHubOidcProvider=true if this AWS
  // account does not already have the token.actions.githubusercontent.com
  // IAM OIDC provider.
  githubRepo: app.node.tryGetContext("githubRepo"),
  githubEnvironment:
    app.node.tryGetContext("githubEnvironment") ?? "production",
  githubOidcSub: app.node.tryGetContext("githubOidcSub"),
  createGitHubOidcProvider,
});

app.synth();
