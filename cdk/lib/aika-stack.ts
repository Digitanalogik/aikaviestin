import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as route53Targets from "aws-cdk-lib/aws-route53-targets";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";

export interface AikaStackProps extends cdk.StackProps {
  /** Public hostname of the site, e.g. aika.viest.in */
  readonly domainName: string;
  /** ARN of an issued ACM certificate covering domainName (must be us-east-1). */
  readonly certificateArn: string;
  /** Absolute path to the Vite production build (repo dist/) to upload. */
  readonly sitePath: string;
  /** Optional Route 53 hosted zone (e.g. viest.in) hosted in this account. */
  readonly zoneName?: string;
}

export class AikaStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: AikaStackProps) {
    super(scope, id, props);

    const { domainName, certificateArn, sitePath, zoneName } = props;

    // The existing *.viest.in wildcard certificate already covers
    // aika.viest.in, so no new certificate is requested. CloudFront requires
    // the certificate in us-east-1; importing it by ARN lets this stack run
    // in eu-north-1, just like the FiboVahti stack.
    const certificate = acm.Certificate.fromCertificateArn(
      this,
      "SiteCertificate",
      certificateArn,
    );

    // Private bucket: only CloudFront (via OAC) can read the objects. Because
    // this stack creates the bucket, CDK adds the OAC allow-statement to the
    // bucket policy automatically (no imported-bucket warning). RETAIN keeps
    // the site content if the stack is destroyed.
    const bucket = new s3.Bucket(this, "SiteBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const distribution = new cloudfront.Distribution(this, "Site", {
      comment: `Aika Viestin static site (${domainName})`,
      defaultRootObject: "index.html",
      domainNames: [domainName],
      certificate,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy:
          cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      },
    });

    // Uploads the Vite build on every deploy and invalidates the CloudFront
    // cache, so day-to-day updates are: npm run build && cdk deploy.
    new s3deploy.BucketDeployment(this, "SiteDeployment", {
      sources: [s3deploy.Source.asset(sitePath)],
      destinationBucket: bucket,
      distribution,
      distributionPaths: ["/*"],
    });

    if (zoneName) {
      if (!domainName.endsWith(`.${zoneName}`)) {
        throw new Error(
          `domainName "${domainName}" must be a subdomain of zone "${zoneName}"`,
        );
      }
      const zone = route53.HostedZone.fromLookup(this, "Zone", {
        domainName: zoneName,
      });
      const label = domainName.slice(0, -(zoneName.length + 1));
      const target = route53.RecordTarget.fromAlias(
        new route53Targets.CloudFrontTarget(distribution),
      );
      new route53.ARecord(this, "SiteAliasA", {
        zone,
        recordName: label,
        target,
      });
      new route53.AaaaRecord(this, "SiteAliasAAAA", {
        zone,
        recordName: label,
        target,
      });
    }

    new cdk.CfnOutput(this, "SiteUrl", {
      value: `https://${domainName}`,
      description: "The site, once the alias records propagate",
    });
    new cdk.CfnOutput(this, "CloudFrontDomain", {
      value: distribution.distributionDomainName,
      description: "Default CloudFront domain of the distribution",
    });
    new cdk.CfnOutput(this, "DistributionId", {
      value: distribution.distributionId,
      description: "Use for manual cache invalidations after content updates",
    });
    new cdk.CfnOutput(this, "BucketName", {
      value: bucket.bucketName,
      description: "Name of the private S3 bucket backing the site",
    });
  }
}
