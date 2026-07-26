import type { SQSEvent } from "aws-lambda";
import { runInvestigation } from "@/lib/agents/orchestrator";
import { runPostmortemGeneration } from "@/lib/agents/postmortem-agent";

// SQS consumer Lambda — processes investigation and postmortem jobs
// Deployed separately from the Next.js app
// Timeout: 5 minutes (300s) to handle long-running AI agent loops
export const handler = async (event: SQSEvent): Promise<void> => {
  for (const record of event.Records) {
    let payload: { type: string; incidentId: string; incident?: unknown };

    try {
      payload = JSON.parse(record.body);
    } catch {
      console.error("[worker] invalid SQS message body:", record.body);
      continue;
    }

    try {
      if (payload.type === "investigation" && payload.incident) {
        console.log(`[worker] running investigation for ${payload.incidentId}`);
        await runInvestigation(payload.incident as Parameters<typeof runInvestigation>[0]);
      } else if (payload.type === "postmortem") {
        console.log(`[worker] running postmortem for ${payload.incidentId}`);
        await runPostmortemGeneration(payload.incidentId);
      } else {
        console.warn("[worker] unknown job type:", payload.type);
      }
    } catch (err) {
      console.error(`[worker] job failed for incident ${payload.incidentId}:`, err);
      // Re-throw so SQS knows to retry (up to the queue's maxReceiveCount)
      throw err;
    }
  }
};
