# Aika Viestin infrastructure (CDK)

Deploys the Vite production build (`../dist/`) of Aika Viestin to a private S3
bucket behind a CloudFront distribution, served over HTTPS at
**https://aika.viest.in**.

## How it works

```
viewer --HTTPS--> CloudFront (existing *.viest.in cert) --OAC--> private S3 bucket
```

- The stack **creates** the bucket (private, Block Public Access, SSE-S3) and
  the CloudFront distribution with Origin Access Control. Because the bucket is
  created by the stack, CDK adds the OAC allow-statement to its policy
  automatically.
- **Certificate:** no new certificate is needed — the existing `viest.in`
  certificate in us-east-1 covers `*.viest.in`, which includes `aika.viest.in`.
  Its ARN is preconfigured as `certificateArn` in `cdk.json`. CloudFront only
  accepts us-east-1 certificates; importing by ARN lets this stack run in
  eu-north-1. To use a dedicated `aika.viest.in` certificate instead, request
  one in us-east-1 and replace the ARN in `cdk.json`.
- **DNS:** the `viest.in` zone is hosted in Route 53 in this account, so alias
  A/AAAA records for `aika` are created automatically. If the zone were hosted
  elsewhere, add a CNAME `aika` pointing at the `CloudFrontDomain` output
  instead.
- **Content:** `BucketDeployment` uploads `../dist/` on every `cdk deploy` and
  invalidates the CloudFront cache (`/*`).
- The bucket uses `RETAIN`: `cdk destroy` removes the distribution and the DNS
  records but **keeps the bucket and its content**.

## Prerequisites

- Node.js >= 22.12 and the CDK CLI (`cdk --version`)
- An authenticated AWS CLI session (`aws login` or standard credentials)
- `cd cdk && npm ci`

## Deploy

```bash
# from the repo root: production build into dist/
npm run build

cd cdk
cdk synth
cdk diff
cdk deploy    # real AWS account: creates bucket, distribution and DNS records
```

The first deployment takes ~15 minutes (CloudFront provisioning). Once the
alias records propagate, https://aika.viest.in serves the app.

## Day-to-day content updates

```bash
npm run build     # repo root: typecheck + Vite build into dist/
cd cdk && cdk deploy
```

## Outputs

`cdk outputs` shows `SiteUrl`, `CloudFrontDomain`, `DistributionId` and
`BucketName` — needed for manual cache invalidations or direct bucket access.
