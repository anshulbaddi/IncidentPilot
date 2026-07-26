import { tool } from "@openai/agents";
import { z } from "zod";

async function postmanFetch(path: string) {
  const apiKey = process.env.POSTMAN_API_KEY;
  if (!apiKey) throw new Error("POSTMAN_API_KEY is not configured");

  const res = await fetch(`https://api.getpostman.com${path}`, {
    headers: {
      "X-Api-Key": apiKey,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) throw new Error(`Postman API ${path} returned ${res.status}`);
  return res.json();
}

export const getMonitorRunDetails = tool({
  name: "get_postman_monitor_run_details",
  description:
    "Fetches the latest run details for a Postman Monitor — including which requests failed, status codes returned, response bodies, and which assertions broke. Use this when the incident came from a Postman Monitor to get exact failure details.",
  parameters: z.object({
    monitorId: z.string().describe("The Postman monitor UID from the alert payload"),
  }),
  execute: async ({ monitorId }) => {
    try {
      const data = await postmanFetch(`/monitors/${monitorId}/runs?limit=1`);
      const run = data.runs?.[0];
      if (!run) return "No runs found for this monitor.";

      const runDetail = await postmanFetch(`/monitors/${monitorId}/runs/${run.uid}`);
      const executions = runDetail.run?.executions ?? [];

      const failedExecutions = executions
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((e: any) => e.assertions?.some((a: any) => a.error))
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((e: any) => ({
          requestName: e.item?.name,
          method: e.request?.method,
          url: e.request?.url,
          statusCode: e.response?.code,
          responseTime: e.response?.responseTime,
          responseBody: e.response?.body?.slice(0, 500),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          failedAssertions: e.assertions
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ?.filter((a: any) => a.error)
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map((a: any) => ({
              assertion: a.assertion,
              error: a.error?.message,
            })),
        }));

      return JSON.stringify({
        monitorId,
        runAt: run.startedAt,
        status: run.status,
        stats: runDetail.run?.stats,
        failedExecutions,
      });
    } catch (e) {
      return `Could not fetch monitor details: ${(e as Error).message}`;
    }
  },
});

export const listMonitorCollections = tool({
  name: "list_postman_monitor_collections",
  description:
    "Lists all Postman Monitors in the workspace. Useful to look up a monitor ID by name if you only have the monitor name from an alert.",
  parameters: z.object({}),
  execute: async () => {
    try {
      const data = await postmanFetch("/monitors");
      return JSON.stringify(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data.monitors?.map((m: any) => ({
          uid: m.uid,
          name: m.name,
          collectionUid: m.collectionUid,
        }))
      );
    } catch (e) {
      return `Could not list monitors: ${(e as Error).message}`;
    }
  },
});
