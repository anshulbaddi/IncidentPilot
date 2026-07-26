import { tool } from "@openai/agents";
import { z } from "zod";
import { slack } from "@/lib/slack";

function resolveChannel() {
  const raw = process.env.SLACK_INCIDENT_CHANNEL ?? "incidents";
  return raw.startsWith("C") ? raw : raw.startsWith("#") ? raw : `#${raw}`;
}

export const postInvestigationBrief = tool({
  name: "post_investigation_brief",
  description:
    "Posts the completed AI investigation brief to Slack. Call this after saving findings. Include all relevant findings — commit, runbook, and impact.",
  parameters: z.object({
    incidentId: z.string().uuid(),
    title: z.string().describe("Incident title"),
    severity: z.string(),
    likelyCause: z.string().describe("Root cause summary (1-2 sentences)"),
    suspectCommit: z.string().optional().describe("Commit SHA of the likely bad commit"),
    suspectAuthor: z.string().optional().describe("Author of the suspect commit"),
    commitMessage: z.string().optional().describe("Commit message of the suspect commit"),
    runbookTitle: z.string().optional().describe("Matched runbook title"),
    runbookActions: z.string().optional().describe("Key action steps from the runbook"),
    impactSummary: z.string().optional().describe("User/service impact summary"),
  }),
  execute: async (params) => {
    const channel = resolveChannel();
    const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/incidents/${params.incidentId}`;

    const severityEmoji: Record<string, string> = {
      p1: "🔴", p2: "🟠", p3: "🟡", unknown: "⚪",
    };
    const emoji = severityEmoji[params.severity] ?? "⚪";

    const blocks = [
      {
        type: "header",
        text: { type: "plain_text", text: `🤖 AI Investigation Complete` },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `${emoji} *${params.title}*` },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*🔍 Likely Cause*\n${params.likelyCause}` },
      },
      ...(params.suspectCommit
        ? [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `*📝 Suspect Commit*\n\`${params.suspectCommit}\`${params.suspectAuthor ? ` by *${params.suspectAuthor}*` : ""}${params.commitMessage ? `\n_${params.commitMessage}_` : ""}`,
              },
            },
          ]
        : []),
      ...(params.runbookTitle
        ? [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `*📖 Runbook Match*\n${params.runbookTitle}${params.runbookActions ? `\n${params.runbookActions}` : ""}`,
              },
            },
          ]
        : []),
      ...(params.impactSummary
        ? [
            {
              type: "section",
              text: { type: "mrkdwn", text: `*📊 Impact*\n${params.impactSummary}` },
            },
          ]
        : []),
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "View Incident" },
            url: dashboardUrl,
            style: "primary",
          },
        ],
      },
    ];

    await slack.chat.postMessage({
      channel,
      text: `🤖 AI Investigation Complete — ${params.title}`,
      blocks,
    });

    return "Investigation brief posted to Slack.";
  },
});
