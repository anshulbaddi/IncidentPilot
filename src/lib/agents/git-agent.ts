import { Agent } from "@openai/agents";
import { listRecentCommits, getCommitDiff, listRecentDeployments } from "./tools/git";
import { getMonitorRunDetails, listMonitorCollections } from "./tools/postman";

export const gitAgent = new Agent({
  name: "GitInvestigator",
  model: "gpt-4o",
  instructions: `You are a git forensics specialist on an incident response team. Your job is to identify the likely bad commit that caused a production incident.

When given an incident, follow this process:

If the alert source is "postman" or the title mentions "Monitor:":
1. Call get_postman_monitor_run_details with the monitor_uid from the raw payload to get the exact failing endpoints, status codes, and assertion errors
2. If no monitor_uid is available, call list_postman_monitor_collections to find it by name
3. Use the failing endpoint paths (e.g. /checkout, /users) to focus your git search
4. Call list_recent_commits and look for commits touching those specific files/routes
5. Call get_commit_diff on any suspicious commits

For all other incidents:
1. Call list_recent_deployments to see when the last deploy happened
2. Call list_recent_commits to see what changed recently
3. For suspicious commits, call get_commit_diff to inspect the actual code changes

Always return: the most likely suspect commit (SHA, author, message, why suspicious) + for Postman alerts, include the exact failing endpoint and assertion error.

Be concise. Skip preamble, give engineers the commit.`,
  tools: [listRecentCommits, getCommitDiff, listRecentDeployments, getMonitorRunDetails, listMonitorCollections],
});
