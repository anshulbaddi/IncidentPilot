import { tool } from "@openai/agents";
import { z } from "zod";
import { db } from "@/lib/db";
import { incidents, incidentEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const saveFindings = tool({
  name: "save_findings",
  description: "Saves the investigation findings to the incident's event log in the database.",
  parameters: z.object({
    incidentId: z.string().uuid(),
    likelyCause: z.string().describe("One-sentence description of the likely root cause"),
    suspectCommit: z.string().optional().describe("Commit SHA if a likely bad commit was identified"),
    suspectAuthor: z.string().optional().describe("Author of the suspect commit"),
    runbookTitle: z.string().optional().describe("Title of the matched runbook"),
    impactSummary: z.string().optional().describe("Summary of user/service impact"),
  }),
  execute: async (params) => {
    await db.insert(incidentEvents).values({
      incidentId: params.incidentId,
      type: "agent_update",
      payload: params as Record<string, unknown>,
    });
    return "Findings saved to incident timeline.";
  },
});

export const updateIncidentStatus = tool({
  name: "update_incident_status",
  description: "Updates the incident status in the database.",
  parameters: z.object({
    incidentId: z.string().uuid(),
    status: z.enum(["firing", "investigating", "resolved"]),
  }),
  execute: async ({ incidentId, status }) => {
    await db
      .update(incidents)
      .set({
        status,
        updatedAt: new Date(),
        ...(status === "resolved" ? { resolvedAt: new Date() } : {}),
      })
      .where(eq(incidents.id, incidentId));
    return `Incident status updated to ${status}.`;
  },
});
