import { tool } from "@openai/agents";
import { z } from "zod";

async function githubFetch(path: string) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  if (!token || !repo) throw new Error("GITHUB_TOKEN and GITHUB_REPO are not configured");

  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) throw new Error(`GitHub API ${path} returned ${res.status}`);
  return res.json();
}

export const listRecentCommits = tool({
  name: "list_recent_commits",
  description:
    "Lists the most recent commits to the default branch. Use this first to see what changed before the incident fired.",
  parameters: z.object({
    count: z.number().describe("Number of commits to fetch (max 20)").default(10),
  }),
  execute: async ({ count }) => {
    try {
      const commits = await githubFetch(`/commits?per_page=${Math.min(count, 20)}`);
      return JSON.stringify(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        commits.map((c: any) => ({
          sha: c.sha.slice(0, 7),
          message: c.commit.message.split("\n")[0],
          author: c.commit.author.name,
          date: c.commit.author.date,
        }))
      );
    } catch (e) {
      return `GitHub not available: ${(e as Error).message}`;
    }
  },
});

export const getCommitDiff = tool({
  name: "get_commit_diff",
  description:
    "Gets the file-level diff for a specific commit SHA. Use this to understand exactly what code changed in a suspect commit.",
  parameters: z.object({
    sha: z.string().describe("The 7-character or full commit SHA to inspect"),
  }),
  execute: async ({ sha }) => {
    try {
      const commit = await githubFetch(`/commits/${sha}`);
      return JSON.stringify({
        sha: (commit.sha as string).slice(0, 7),
        message: commit.commit.message,
        author: commit.commit.author.name,
        date: commit.commit.author.date,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        files: commit.files?.map((f: any) => ({
          filename: f.filename,
          status: f.status,
          additions: f.additions,
          deletions: f.deletions,
          patch: typeof f.patch === "string" ? f.patch.slice(0, 600) : null,
        })),
      });
    } catch (e) {
      return `Could not fetch commit: ${(e as Error).message}`;
    }
  },
});

export const listRecentDeployments = tool({
  name: "list_recent_deployments",
  description:
    "Lists recent GitHub Actions workflow runs to identify when the last deployment happened and which commit it deployed.",
  parameters: z.object({}),
  execute: async () => {
    try {
      const data = await githubFetch(`/actions/runs?per_page=5&status=completed`);
      return JSON.stringify(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data.workflow_runs?.map((r: any) => ({
          name: r.name,
          status: r.conclusion,
          branch: r.head_branch,
          commit: (r.head_sha as string).slice(0, 7),
          created_at: r.created_at,
          updated_at: r.updated_at,
        }))
      );
    } catch (e) {
      return `Could not fetch deployments: ${(e as Error).message}`;
    }
  },
});
