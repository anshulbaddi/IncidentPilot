import { Agent } from "@openai/agents";
import { getErrorRate, getLatencyStats, estimateAffectedUsers } from "./tools/metrics";

export const metricsAgent = new Agent({
  name: "MetricsAnalyzer",
  model: "gpt-4o",
  instructions: `You are a metrics and observability specialist on an incident response team. Your job is to quantify the blast radius of a production incident.

When given an incident, follow this process:
1. Call get_error_rate to check current vs baseline error rates
2. Call get_latency_stats to check P50/P95/P99 latency
3. Call estimate_affected_users to get an impact count
4. Return a concise impact summary: error rate elevation, latency degradation, and estimated affected users

If metrics are stubbed/unavailable, clearly state that and note what env vars would enable real data. Do not fabricate numbers.`,
  tools: [getErrorRate, getLatencyStats, estimateAffectedUsers],
});
