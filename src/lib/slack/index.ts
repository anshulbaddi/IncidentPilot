import { WebClient } from "@slack/web-api";

export const slack = new WebClient(process.env.SLACK_BOT_TOKEN);

function getChannel() {
  const raw = process.env.SLACK_INCIDENT_CHANNEL ?? "incidents";
  // Channel IDs (C...) don't need a # prefix; names do
  const channel = raw.startsWith("C") ? raw : raw.startsWith("#") ? raw : `#${raw}`;
  console.log("[slack] posting to channel:", channel);
  return channel;
}

export async function postIncidentAlert(incident: {
  id: string;
  title: string;
  severity: string;
  alertSource: string;
  startedAt: Date;
}) {
  const severityEmoji: Record<string, string> = {
    p1: "🔴",
    p2: "🟠",
    p3: "🟡",
    unknown: "⚪",
  };

  const emoji = severityEmoji[incident.severity] ?? "⚪";
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/incidents/${incident.id}`;

  return slack.chat.postMessage({
    channel: getChannel(),
    text: `${emoji} *INCIDENT ALERT* — ${incident.title}`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `${emoji} INCIDENT — ${incident.title}`,
        },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Severity:* ${incident.severity.toUpperCase()}` },
          { type: "mrkdwn", text: `*Source:* ${incident.alertSource}` },
          { type: "mrkdwn", text: `*Started:* <!date^${Math.floor(incident.startedAt.getTime() / 1000)}^{time} {date_short}|${incident.startedAt.toISOString()}>` },
          { type: "mrkdwn", text: `*Status:* 🔥 Firing` },
        ],
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "View Incident" },
            url: dashboardUrl,
            style: "danger",
          },
        ],
      },
      {
        type: "context",
        elements: [
          { type: "mrkdwn", text: `IncidentPilot is investigating… results will post here shortly.` },
        ],
      },
    ],
  });
}
