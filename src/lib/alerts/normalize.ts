import { z } from "zod";

export type NormalizedAlert = {
  alertId: string;
  title: string;
  severity: "p1" | "p2" | "p3" | "unknown";
  status: "firing" | "resolved";
  source: string;
};

// PagerDuty webhook v3
const pagerdutySchema = z.object({
  event: z.object({
    event_type: z.string(),
    data: z.object({
      id: z.string(),
      title: z.string(),
      urgency: z.string().optional(),
      status: z.string().optional(),
    }),
  }),
});

// Grafana Alertmanager webhook
const grafanaSchema = z.object({
  alerts: z.array(
    z.object({
      status: z.string(),
      labels: z.record(z.string(), z.string()),
      annotations: z.record(z.string(), z.string()).optional(),
      fingerprint: z.string().optional(),
    })
  ),
});

// Postman Monitor webhook
const postmanSchema = z.object({
  monitor_uid: z.string().optional(),
  monitor: z.string().optional(),       // monitor name
  collection: z.string().optional(),    // collection name
  status: z.string().optional(),        // "failed" | "passed"
  finished_at: z.string().optional(),
  stats: z.object({
    assertions: z.object({ total: z.number(), failed: z.number() }).optional(),
    requests: z.object({ total: z.number(), failed: z.number() }).optional(),
  }).optional(),
  executions: z.array(
    z.object({
      item: z.object({ name: z.string() }).optional(),
      response: z.object({
        code: z.number().optional(),
        responseTime: z.number().optional(),
      }).optional(),
      assertions: z.array(
        z.object({
          assertion: z.string().optional(),
          failed: z.boolean().optional(),
          error: z.object({ message: z.string() }).optional(),
        })
      ).optional(),
    })
  ).optional(),
});

// Datadog webhook
const datadogSchema = z.object({
  id: z.union([z.string(), z.number()]),
  title: z.string(),
  priority: z.string().optional(),
  alert_type: z.string().optional(),
});

function mapPagerDutySeverity(urgency?: string): NormalizedAlert["severity"] {
  if (urgency === "high") return "p1";
  if (urgency === "low") return "p2";
  return "unknown";
}

function mapGrafanaSeverity(labels: Record<string, string>): NormalizedAlert["severity"] {
  const sev = (labels.severity ?? labels.priority ?? "").toLowerCase();
  if (sev === "critical" || sev === "p1") return "p1";
  if (sev === "high" || sev === "warning" || sev === "p2") return "p2";
  if (sev === "low" || sev === "p3") return "p3";
  return "unknown";
}

function mapPostmanSeverity(failedAssertions: number, totalAssertions: number): NormalizedAlert["severity"] {
  if (totalAssertions === 0) return "unknown";
  const failRate = failedAssertions / totalAssertions;
  if (failRate >= 0.5) return "p1";
  if (failRate >= 0.2) return "p2";
  return "p3";
}

function mapDatadogSeverity(priority?: string): NormalizedAlert["severity"] {
  if (priority === "P1") return "p1";
  if (priority === "P2") return "p2";
  if (priority === "P3") return "p3";
  return "unknown";
}

export function normalizeAlert(source: string, body: unknown): NormalizedAlert | null {
  try {
    if (source === "pagerduty") {
      const parsed = pagerdutySchema.parse(body);
      const { data, event_type } = parsed.event;
      return {
        alertId: data.id,
        title: data.title,
        severity: mapPagerDutySeverity(data.urgency),
        status: event_type.includes("resolve") ? "resolved" : "firing",
        source: "pagerduty",
      };
    }

    if (source === "grafana") {
      const parsed = grafanaSchema.parse(body);
      const alert = parsed.alerts[0];
      if (!alert) return null;
      return {
        alertId: alert.fingerprint ?? crypto.randomUUID(),
        title: alert.annotations?.summary ?? alert.labels.alertname ?? "Unknown Alert",
        severity: mapGrafanaSeverity(alert.labels),
        status: alert.status === "resolved" ? "resolved" : "firing",
        source: "grafana",
      };
    }

    if (source === "postman") {
      const parsed = postmanSchema.parse(body);
      const isPassed = (parsed.status ?? "").toLowerCase() === "passed";
      const failedAssertions = parsed.stats?.assertions?.failed ?? 0;
      const totalAssertions = parsed.stats?.assertions?.total ?? 0;
      const failedRequests = parsed.stats?.requests?.failed ?? 0;

      // Build a descriptive title from failed executions
      const failedEndpoints = (parsed.executions ?? [])
        .filter((e) => e.assertions?.some((a) => a.failed))
        .map((e) => e.item?.name)
        .filter(Boolean)
        .slice(0, 3)
        .join(", ");

      const monitorName = parsed.monitor ?? "Postman Monitor";
      const title = failedEndpoints
        ? `Monitor: ${monitorName} — ${failedEndpoints} failed`
        : `Monitor: ${monitorName} — ${failedRequests} request(s) failed`;

      return {
        alertId: parsed.monitor_uid ?? crypto.randomUUID(),
        title,
        severity: mapPostmanSeverity(failedAssertions, totalAssertions),
        status: isPassed ? "resolved" : "firing",
        source: "postman",
      };
    }

    if (source === "datadog") {
      const parsed = datadogSchema.parse(body);
      return {
        alertId: String(parsed.id),
        title: parsed.title,
        severity: mapDatadogSeverity(parsed.priority),
        status: parsed.alert_type === "recovery" ? "resolved" : "firing",
        source: "datadog",
      };
    }

    // Generic / custom webhook — best-effort extraction
    const generic = body as Record<string, unknown>;
    const rawStatus = String(generic.status ?? "firing").toLowerCase();
    const resolvedTerms = ["resolved", "ok", "recovery", "closed", "fixed"];
    const isResolved = resolvedTerms.some((t) => rawStatus.includes(t));
    return {
      alertId: String(generic.id ?? generic.alert_id ?? crypto.randomUUID()),
      title: String(generic.title ?? generic.message ?? generic.name ?? "Unknown Alert"),
      severity: "unknown",
      status: isResolved ? "resolved" : "firing",
      source: "custom",
    };
  } catch {
    return null;
  }
}
