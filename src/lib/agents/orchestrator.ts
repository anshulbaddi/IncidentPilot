import { run } from "@openai/agents";
import { gitAgent } from "./git-agent";
import { metricsAgent } from "./metrics-agent";
import { runbookAgent } from "./runbook-agent";
import { reporterAgent } from "./reporter-agent";
import { type Incident } from "@/lib/db/schema";

export async function runInvestigation(incident: Incident): Promise<void> {
  const incidentContext = `
INCIDENT DETAILS:
- ID: ${incident.id}
- Title: ${incident.title}
- Severity: ${incident.severity.toUpperCase()}
- Source: ${incident.alertSource}
- Started at: ${new Date(incident.startedAt).toISOString()}
- Raw payload: ${JSON.stringify(incident.rawPayload, null, 2)}
`.trim();

  console.log(`[orchestrator] starting investigation for incident ${incident.id}`);

  // Run all three specialist agents in parallel
  const [gitResult, metricsResult, runbookResult] = await Promise.all([
    run(gitAgent, `${incidentContext}\n\nInvestigate the git history for the likely bad commit.`).catch(
      (e: Error) => ({ finalOutput: `Git investigation failed: ${e.message}` })
    ),
    run(metricsAgent, `${incidentContext}\n\nAnalyze the metrics and quantify the blast radius.`).catch(
      (e: Error) => ({ finalOutput: `Metrics analysis failed: ${e.message}` })
    ),
    run(runbookAgent, `${incidentContext}\n\nSearch for a matching runbook and extract action steps.`).catch(
      (e: Error) => ({ finalOutput: `Runbook search failed: ${e.message}` })
    ),
  ]);

  console.log(`[orchestrator] all specialist agents complete, running reporter`);

  // Reporter synthesizes all findings and posts to Slack
  const reporterPrompt = `
${incidentContext}

---
GIT INVESTIGATION FINDINGS:
${gitResult.finalOutput}

---
METRICS ANALYSIS:
${metricsResult.finalOutput}

---
RUNBOOK FINDINGS:
${runbookResult.finalOutput}

---
Synthesize these findings, save them, and post the investigation brief to Slack now.
`.trim();

  await run(reporterAgent, reporterPrompt).catch((e: Error) =>
    console.error(`[orchestrator] reporter failed: ${e.message}`)
  );

  console.log(`[orchestrator] investigation complete for incident ${incident.id}`);
}
