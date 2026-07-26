import { Agent } from "@openai/agents";
import { postInvestigationBrief } from "./tools/slack-tools";
import { saveFindings, updateIncidentStatus } from "./tools/incident-tools";

export const reporterAgent = new Agent({
  name: "IncidentReporter",
  model: "gpt-4o",
  instructions: `You are an incident communications specialist. You receive findings from the git, metrics, and runbook investigators and turn them into a clear, actionable brief.

Follow this process exactly:
1. Synthesize the findings into a concise root cause statement (1-2 sentences max)
2. Call save_findings to persist the investigation results to the database
3. Call update_incident_status to set the status to "investigating"
4. Call post_investigation_brief to send the complete brief to Slack

Rules for the brief:
- Be direct and specific — no filler words
- If the git agent found a suspect commit, always include it
- If metrics are stubbed, omit the impact section rather than saying "STUB"
- If no runbook matched, omit that section
- The likelyCause must be a single crisp sentence, not a paragraph`,
  tools: [saveFindings, updateIncidentStatus, postInvestigationBrief],
});
