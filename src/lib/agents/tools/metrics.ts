import { tool } from "@openai/agents";
import { z } from "zod";

// Stubbed — wire DATADOG_API_KEY or GRAFANA_API_KEY + GRAFANA_URL to enable real data

export const getErrorRate = tool({
  name: "get_error_rate",
  description:
    "Gets the current error rate vs baseline for a service. Returns whether the error rate is elevated and by how much.",
  parameters: z.object({
    service: z.string().describe("Service name to check (e.g. 'api', 'payments')").optional(),
    window_minutes: z.number().describe("Time window to measure").default(15),
  }),
  execute: async ({ service, window_minutes }) => {
    if (process.env.DATADOG_API_KEY) {
      // TODO: wire real Datadog query
      return JSON.stringify({ note: "Datadog key found but query not yet implemented" });
    }
    return JSON.stringify({
      service: service ?? "all",
      window_minutes,
      status: "STUB — add DATADOG_API_KEY or GRAFANA_API_KEY to enable real metrics",
    });
  },
});

export const getLatencyStats = tool({
  name: "get_latency_stats",
  description: "Gets P50 / P95 / P99 latency for a service over a time window.",
  parameters: z.object({
    service: z.string().optional(),
    window_minutes: z.number().default(15),
  }),
  execute: async ({ service, window_minutes }) => {
    return JSON.stringify({
      service: service ?? "all",
      window_minutes,
      status: "STUB — add DATADOG_API_KEY or GRAFANA_API_KEY to enable real metrics",
    });
  },
});

export const estimateAffectedUsers = tool({
  name: "estimate_affected_users",
  description:
    "Estimates the number of users impacted during the incident window based on error volume and traffic data.",
  parameters: z.object({
    window_minutes: z.number().default(15),
  }),
  execute: async ({ window_minutes }) => {
    return JSON.stringify({
      window_minutes,
      status: "STUB — add DATADOG_API_KEY or GRAFANA_API_KEY to enable real impact data",
    });
  },
});
