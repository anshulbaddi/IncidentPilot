/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: "incidentpilot",
      removal: input?.stage === "production" ? "retain" : "remove",
      protect: ["production"].includes(input?.stage),
      home: "aws",
    };
  },
  async run() {
    // Shared env vars for both the app and the worker
    const sharedEnv = {
      DATABASE_URL: process.env.DATABASE_URL!,
      OPENAI_API_KEY: process.env.OPENAI_API_KEY!,
      SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN!,
      SLACK_INCIDENT_CHANNEL: process.env.SLACK_INCIDENT_CHANNEL!,
      GITHUB_REPO: process.env.GITHUB_REPO!,
      GITHUB_TOKEN: process.env.GITHUB_TOKEN!,
      POSTMAN_API_KEY: process.env.POSTMAN_API_KEY!,
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY!,
      CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY!,
      NEXT_PUBLIC_CLERK_SIGN_IN_URL: "/sign-in",
      NEXT_PUBLIC_CLERK_SIGN_UP_URL: "/sign-up",
      NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL: "/dashboard",
      NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL: "/dashboard",
    };

    // SQS FIFO queue for background AI jobs
    // visibilityTimeout must be >= Lambda timeout (300s)
    const queue = new sst.aws.Queue("IncidentJobs", {
      fifo: true,
      visibilityTimeout: "6 minutes",
    });

    // Worker Lambda — triggered by SQS, handles long-running AI agent jobs
    queue.subscribe({
      handler: "src/lambda/worker.handler",
      timeout: "5 minutes",
      memory: "1024 MB",
      environment: sharedEnv,
      nodejs: {
        install: ["@openai/agents", "@aws-sdk/client-sqs", "@neondatabase/serverless"],
      },
    });

    // Next.js app — Lambda + CloudFront CDN + S3 static assets
    const site = new sst.aws.Nextjs("IncidentPilot", {
      link: [queue],
      environment: {
        ...sharedEnv,
        SQS_QUEUE_URL: queue.url,
        NEXT_PUBLIC_APP_URL: "https://d2is12dzj7ph2z.cloudfront.net",
      },
    });

    return {
      url: site.url,
    };
  },
});
