import { tool } from "@openai/agents";
import { z } from "zod";
import { db } from "@/lib/db";
import { incidents, incidentEvents, postmortems } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";

export const getIncidentTimeline = tool({
  name: "get_incident_timeline",
  description:
    "Fetches the full incident details and complete event timeline. Use this first to understand everything that happened during the incident.",
  parameters: z.object({
    incidentId: z.string().uuid(),
  }),
  execute: async ({ incidentId }) => {
    const [incident] = await db
      .select()
      .from(incidents)
      .where(eq(incidents.id, incidentId))
      .limit(1);

    if (!incident) return "Incident not found.";

    const events = await db
      .select()
      .from(incidentEvents)
      .where(eq(incidentEvents.incidentId, incidentId))
      .orderBy(asc(incidentEvents.createdAt));

    const durationMs = incident.resolvedAt
      ? new Date(incident.resolvedAt).getTime() - new Date(incident.startedAt).getTime()
      : null;
    const durationMins = durationMs ? Math.round(durationMs / 60000) : null;

    return JSON.stringify({
      incident: {
        id: incident.id,
        title: incident.title,
        severity: incident.severity,
        alertSource: incident.alertSource,
        status: incident.status,
        startedAt: incident.startedAt,
        resolvedAt: incident.resolvedAt,
        durationMinutes: durationMins,
      },
      events: events.map((e) => ({
        type: e.type,
        createdAt: e.createdAt,
        payload: e.payload,
      })),
    });
  },
});

export const savePostmortem = tool({
  name: "save_postmortem",
  description:
    "Saves the generated postmortem markdown to the database. Call this after writing the full postmortem.",
  parameters: z.object({
    incidentId: z.string().uuid(),
    contentMd: z.string().describe("The full postmortem in markdown format"),
  }),
  execute: async ({ incidentId, contentMd }) => {
    const existing = await db
      .select()
      .from(postmortems)
      .where(eq(postmortems.incidentId, incidentId))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(postmortems)
        .set({ contentMd, status: "draft" })
        .where(eq(postmortems.incidentId, incidentId));
    } else {
      await db.insert(postmortems).values({ incidentId, contentMd, status: "draft" });
    }

    return `Postmortem saved for incident ${incidentId}.`;
  },
});

export const postPostmortemToSlack = tool({
  name: "post_postmortem_to_slack",
  description: "Posts a Slack notification that the postmortem is ready, with a link to view it.",
  parameters: z.object({
    incidentId: z.string().uuid(),
    title: z.string(),
    durationMinutes: z.number().nullable(),
    rootCause: z.string().describe("One sentence root cause summary"),
    actionItemCount: z.number().describe("Number of action items in the postmortem"),
  }),
  execute: async ({ incidentId, title, durationMinutes, rootCause, actionItemCount }) => {
    const { slack } = await import("@/lib/slack");
    const raw = process.env.SLACK_INCIDENT_CHANNEL ?? "incidents";
    const channel = raw.startsWith("C") ? raw : raw.startsWith("#") ? raw : `#${raw}`;
    const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/incidents/${incidentId}/postmortem`;

    await slack.chat.postMessage({
      channel,
      text: `✅ Postmortem ready — ${title}`,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: "✅ Postmortem Ready" },
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: `*${title}*` },
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Duration:* ${durationMinutes != null ? `${durationMinutes} minutes` : "Unknown"}`,
            },
            { type: "mrkdwn", text: `*Action Items:* ${actionItemCount}` },
          ],
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: `*Root Cause:* ${rootCause}` },
        },
        {
          type: "actions",
          elements: [
            {
              type: "button",
              text: { type: "plain_text", text: "View Postmortem" },
              url: dashboardUrl,
              style: "primary",
            },
          ],
        },
      ],
    });

    return "Postmortem notification posted to Slack.";
  },
});
