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

The first deployment took about 4 minutes; CloudFront provisioning can take
longer. Once the alias records propagate, https://aika.viest.in serves the app.

## Day-to-day content updates

```bash
npm run build     # repo root: typecheck + Vite build into dist/
cd cdk && cdk deploy
```

## Outputs

`cdk outputs` shows `SiteUrl`, `CloudFrontDomain`, `DistributionId` and
`BucketName` — needed for manual cache invalidations or direct bucket access.

## Deployed resources

Values from the first deployment (2026-12-30); `cdk outputs` always shows the
current ones:

- Bucket: `aikastack-sitebucket397a1860-ctiplvviajgl`
- Distribution ID: `EFKSZ68R5LIM3`
- CloudFront domain: `d2lbr6vqmvrp67.cloudfront.net`
- Site: https://aika.viest.in

For a manual cache invalidation after uploading files directly to the bucket:

```bash
aws cloudfront create-invalidation --distribution-id EFKSZ68R5LIM3 --paths "/*"
```

## Verify after deploy

```bash
curl -sI https://aika.viest.in/          # expect HTTP/2 200
curl -s https://aika.viest.in/ | grep -o '<title>[^<]*</title>'
```

If the custom domain does not resolve yet, the Route 53 alias records can take
a few minutes to propagate; the site is already reachable on the
`CloudFrontDomain` output. A local resolver that cached an earlier NXDOMAIN can
be flushed with `sudo resolvectl flush-caches`.

## Troubleshooting

- **Non-interactive shells**: CDK asks for confirmation on IAM changes and
  cannot prompt without a TTY. After reviewing `cdk diff`, rerun with
  `cdk deploy --require-approval never`.
- **`cdk destroy`**: removes the distribution and the DNS records but keeps the
  bucket (RETAIN). Delete the bucket manually if you also want its content
  gone.
