import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { incidents, incidentEvents } from "@/lib/db/schema";
import { normalizeAlert } from "@/lib/alerts/normalize";
import { postIncidentAlert } from "@/lib/slack";
import { scheduleInvestigation, schedulePostmortem } from "@/lib/queue";
import { eq, and, gte, inArray, ne } from "drizzle-orm";

// source is passed as a query param: /api/alerts/in?source=pagerduty
export async function POST(req: NextRequest) {
  const source = req.nextUrl.searchParams.get("source") ?? "custom";

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const normalized = normalizeAlert(source, body);
  if (!normalized) {
    return NextResponse.json({ error: "Could not parse alert payload" }, { status: 422 });
  }

  // Dedup: if we already have a firing incident for this alertId, skip
  const existing = await db
    .select()
    .from(incidents)
    .where(eq(incidents.alertId, normalized.alertId))
    .limit(1);

  if (existing.length > 0 && ["firing", "investigating"].includes(existing[0].status) && normalized.status === "firing") {
    return NextResponse.json({ deduplicated: true, incidentId: existing[0].id }, { status: 200 });
  }

  // If it's a resolve event for an existing incident, update it and generate postmortem
  if (normalized.status === "resolved" && existing.length > 0) {
    const resolvedIncidentId = existing[0].id;

    await db
      .update(incidents)
      .set({ status: "resolved", resolvedAt: new Date(), updatedAt: new Date() })
      .where(eq(incidents.alertId, normalized.alertId));

    await db.insert(incidentEvents).values({
      incidentId: resolvedIncidentId,
      type: "resolved",
      payload: { source, rawPayload: body },
    });

    after(async () => {
      try {
        await schedulePostmortem(resolvedIncidentId);
      } catch (err) {
        console.error("[postmortem] generation failed:", err);
      }
    });

    return NextResponse.json({ resolved: true, incidentId: resolvedIncidentId }, { status: 200 });
  }

  // Correlation: look for a related open incident from the same source in the last 30 min
  if (normalized.status === "firing") {
    const windowStart = new Date(Date.now() - 30 * 60 * 1000);
    const related = await db
      .select()
      .from(incidents)
      .where(
        and(
          eq(incidents.alertSource, normalized.source),
          inArray(incidents.status, ["firing", "investigating"]),
          gte(incidents.startedAt, windowStart),
          ne(incidents.alertId, normalized.alertId)
        )
      )
      .limit(1);

    if (related.length > 0) {
      await db.insert(incidentEvents).values({
        incidentId: related[0].id,
        type: "correlated_alert",
        payload: { source, normalizedAlert: normalized, rawPayload: body },
      });
      return NextResponse.json({ correlated: true, incidentId: related[0].id }, { status: 200 });
    }
  }

  // Create new incident
  const [incident] = await db
    .insert(incidents)
    .values({
      alertSource: normalized.source,
      alertId: normalized.alertId,
      title: normalized.title,
      severity: normalized.severity,
      status: "firing",
      rawPayload: body as Record<string, unknown>,
      startedAt: new Date(),
    })
    .returning();

  await db.insert(incidentEvents).values({
    incidentId: incident.id,
    type: "alert_received",
    payload: { source, normalizedAlert: normalized },
  });

  // Post to Slack (non-blocking — don't fail the request if Slack is down)
  try {
    await postIncidentAlert({
      id: incident.id,
      title: incident.title,
      severity: incident.severity,
      alertSource: incident.alertSource,
      startedAt: incident.startedAt,
    });

    await db.insert(incidentEvents).values({
      incidentId: incident.id,
      type: "slack_posted",
      payload: { channel: process.env.SLACK_INCIDENT_CHANNEL },
    });
  } catch (err) {
    console.error("[slack] failed to post incident alert:", err);
  }

  // Schedule investigation — uses SQS in production, runs inline locally
  after(async () => {
    try {
      await scheduleInvestigation(incident);
    } catch (err) {
      console.error("[investigation] failed:", err);
    }
  });

  return NextResponse.json({ incidentId: incident.id }, { status: 201 });
}
