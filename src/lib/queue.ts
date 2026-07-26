import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";
import type { Incident } from "@/lib/db/schema";

type JobType = "investigation" | "postmortem";

interface QueuePayload {
  type: JobType;
  incidentId: string;
  incident?: Incident;
}

async function publishToSQS(payload: QueuePayload) {
  const client = new SQSClient({ region: process.env.AWS_REGION ?? "us-east-1" });
  await client.send(
    new SendMessageCommand({
      QueueUrl: process.env.SQS_QUEUE_URL!,
      MessageBody: JSON.stringify(payload),
      MessageGroupId: payload.incidentId, // FIFO queue — one job per incident at a time
    })
  );
}

export async function scheduleInvestigation(incident: Incident): Promise<void> {
  if (process.env.SQS_QUEUE_URL) {
    await publishToSQS({ type: "investigation", incidentId: incident.id, incident });
  } else {
    // Local dev: run inline (wrapped in after() at the call site)
    const { runInvestigation } = await import("@/lib/agents/orchestrator");
    await runInvestigation(incident);
  }
}

export async function schedulePostmortem(incidentId: string): Promise<void> {
  if (process.env.SQS_QUEUE_URL) {
    await publishToSQS({ type: "postmortem", incidentId });
  } else {
    const { runPostmortemGeneration } = await import("@/lib/agents/postmortem-agent");
    await runPostmortemGeneration(incidentId);
  }
}
