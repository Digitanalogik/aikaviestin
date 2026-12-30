import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, it } from "node:test";
import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { AikaStack } from "../lib/aika-stack.ts";

function withTempSite(run: (sitePath: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aika-cdk-test-"));
  fs.writeFileSync(
    path.join(dir, "index.html"),
    "<!doctype html><title>Test</title>",
  );
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe("AikaStack security and GitHub OIDC configuration", () => {
  it("provisions a private retained S3 bucket, HTTPS CloudFront with OAC, and a least-privilege GitHub OIDC role", () => {
    withTempSite((sitePath) => {
      const app = new cdk.App();
      const stack = new AikaStack(app, "AikaTestStack", {
        env: { account: "111122223333", region: "eu-north-1" },
        domainName: "aika.viest.in",
        certificateArn:
          "arn:aws:acm:us-east-1:111122223333:certificate/00000000-0000-0000-0000-000000000000",
        sitePath,
        githubRepo: "Digitanalogik/aikaviestin",
        githubEnvironment: "production",
        githubOidcSub:
          "repo:Digitanalogik@45005414/aikaviestin@1517287422:environment:production",
        createGitHubOidcProvider: false,
      });

      const template = Template.fromStack(stack);

      template.hasResource("AWS::S3::Bucket", {
        DeletionPolicy: "Retain",
        UpdateReplacePolicy: "Retain",
        Properties: {
          PublicAccessBlockConfiguration: {
            BlockPublicAcls: true,
            BlockPublicPolicy: true,
            IgnorePublicAcls: true,
            RestrictPublicBuckets: true,
          },
          OwnershipControls: {
            Rules: [{ ObjectOwnership: "BucketOwnerEnforced" }],
          },
          BucketEncryption: {
            ServerSideEncryptionConfiguration: [
              { ServerSideEncryptionByDefault: { SSEAlgorithm: "AES256" } },
            ],
          },
        },
      });

      template.hasResourceProperties("AWS::CloudFront::Distribution", {
        DistributionConfig: {
          DefaultRootObject: "index.html",
          Aliases: ["aika.viest.in"],
          DefaultCacheBehavior: {
            ViewerProtocolPolicy: "redirect-to-https",
          },
          ViewerCertificate: {
            MinimumProtocolVersion: "TLSv1.2_2021",
          },
        },
      });

      template.resourceCountIs("AWS::CloudFront::OriginAccessControl", 1);

      template.hasResourceProperties("AWS::IAM::Role", {
        RoleName: "aika-viestin-github-deploy",
        MaxSessionDuration: 3600,
        AssumeRolePolicyDocument: {
          Statement: [
            {
              Action: "sts:AssumeRoleWithWebIdentity",
              Effect: "Allow",
              Principal: {
                Federated: {
                  "Fn::Join": [
                    "",
                    [
                      "arn:",
                      { Ref: "AWS::Partition" },
                      ":iam::111122223333:oidc-provider/token.actions.githubusercontent.com",
                    ],
                  ],
                },
              },
              Condition: {
                StringEquals: {
                  "token.actions.githubusercontent.com:aud":
                    "sts.amazonaws.com",
                  "token.actions.githubusercontent.com:sub":
                    "repo:Digitanalogik@45005414/aikaviestin@1517287422:environment:production",
                },
              },
            },
          ],
        },
      });

      // Confirm no wildcard "*" resource is granted to the GitHub deploy role policy.
      const policies = template.findResources("AWS::IAM::Policy", {
        Properties: {
          Roles: Match.arrayWith([
            Match.objectLike({
              Ref: Match.stringLikeRegexp("^GitHubDeployRole"),
            }),
          ]),
        },
      });
      const policyList = Object.values(policies);
      assert.equal(policyList.length, 1);

      const statements = policyList[0].Properties.PolicyDocument
        .Statement as Array<{
        Sid?: string;
        Action: string | string[];
        Resource: unknown;
      }>;
      const sids = statements.map((s) => s.Sid).sort();
      assert.deepEqual(sids, [
        "CloudFrontInvalidation",
        "SiteBucketList",
        "SiteBucketObjectSync",
      ]);

      for (const stmt of statements) {
        assert.notEqual(stmt.Resource, "*");
      }

      template.hasOutput("GitHubDeployRoleArn", {});
    });
  });

  it("creates an account-level GitHub OIDC provider only when createGitHubOidcProvider is true", () => {
    withTempSite((sitePath) => {
      const app = new cdk.App();
      const stack = new AikaStack(app, "AikaOidcCreateStack", {
        env: { account: "111122223333", region: "eu-north-1" },
        domainName: "aika.viest.in",
        certificateArn:
          "arn:aws:acm:us-east-1:111122223333:certificate/00000000-0000-0000-0000-000000000000",
        sitePath,
        githubRepo: "Digitanalogik/aikaviestin",
        createGitHubOidcProvider: true,
      });

      const template = Template.fromStack(stack);
      template.hasResourceProperties("Custom::AWSCDKOpenIdConnectProvider", {
        Url: "https://token.actions.githubusercontent.com",
        ClientIDList: ["sts.amazonaws.com"],
      });
    });
  });
});
