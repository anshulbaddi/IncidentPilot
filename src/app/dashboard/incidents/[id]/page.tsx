import { db } from "@/lib/db";
import { incidents, incidentEvents, postmortems } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import ResolveButton from "./resolve-button";
import FeedbackButtons from "./feedback-buttons";

const SEVERITY_COLOR: Record<string, string> = {
  p1: "text-red-400",
  p2: "text-orange-400",
  p3: "text-yellow-400",
  unknown: "text-gray-400",
};

const EVENT_ICON: Record<string, string> = {
  alert_received: "🔔",
  slack_posted: "💬",
  resolved: "✅",
  agent_update: "🤖",
  correlated_alert: "🔗",
};

const EVENT_LABEL: Record<string, string> = {
  alert_received: "Alert received",
  slack_posted: "Slack notification sent",
  resolved: "Incident resolved",
  agent_update: "AI investigation complete",
  correlated_alert: "Correlated alert received",
};

function formatDuration(start: Date, end?: Date | null) {
  const ms = (end ?? new Date()).getTime() - start.getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

type InvestigationPayload = {
  incidentId?: string;
  likelyCause?: string;
  suspectCommit?: string;
  suspectAuthor?: string;
  runbookTitle?: string;
  impactSummary?: string;
};

export default async function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const [incident] = await db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
  if (!incident) notFound();

  const [events, postmortemRows] = await Promise.all([
    db.select().from(incidentEvents).where(eq(incidentEvents.incidentId, id)).orderBy(asc(incidentEvents.createdAt)),
    db.select().from(postmortems).where(eq(postmortems.incidentId, id)).limit(1),
  ]);

  const isResolved = incident.status === "resolved";
  const hasPostmortem = postmortemRows.length > 0;
  const duration = formatDuration(
    new Date(incident.startedAt),
    incident.resolvedAt ? new Date(incident.resolvedAt) : null
  );

  const investigationEvent = events.find((e) => e.type === "agent_update");
  const investigation = investigationEvent?.payload as InvestigationPayload | null;

  return (
    <div className="space-y-8">
      <div className="flex items-start gap-4">
        <Link href="/dashboard" className="text-gray-500 hover:text-white mt-1 shrink-0">← back</Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-1">
            <span className={`text-sm font-bold uppercase ${SEVERITY_COLOR[incident.severity]}`}>
              {incident.severity}
            </span>
            <span className={`text-sm px-2 py-0.5 rounded uppercase font-medium ${
              isResolved ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
            }`}>
              {incident.status}
            </span>
          </div>
          <h1 className="text-2xl font-bold">{incident.title}</h1>
          <p className="text-gray-500 text-sm mt-1">
            {incident.alertSource} · {new Date(incident.startedAt).toLocaleString()} · {duration}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          {hasPostmortem && (
            <Link
              href={`/dashboard/incidents/${id}/postmortem`}
              className="px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-sm font-medium rounded-lg transition-colors"
            >
              View Postmortem
            </Link>
          )}
          {!isResolved && <ResolveButton incidentId={id} />}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Source", value: incident.alertSource },
          { label: "Severity", value: incident.severity.toUpperCase() },
          { label: "Duration", value: duration },
          { label: "Alert ID", value: incident.alertId.slice(0, 12) + "…" },
        ].map(({ label, value }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
            <p className="font-medium mt-1">{value}</p>
          </div>
        ))}
      </div>

      {investigation ? (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider">AI Investigation</h2>
            <FeedbackButtons incidentId={id} current={incident.aiFeedback ?? null} />
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 space-y-5">
            {investigation.likelyCause && (
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Likely Cause</p>
                <p className="font-medium text-white">{investigation.likelyCause}</p>
              </div>
            )}
            {investigation.suspectCommit && (
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Suspect Commit</p>
                <p className="font-mono text-sm text-orange-300">{investigation.suspectCommit}</p>
                {investigation.suspectAuthor && (
                  <p className="text-xs text-gray-500 mt-0.5">by {investigation.suspectAuthor}</p>
                )}
              </div>
            )}
            {investigation.runbookTitle && (
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Matched Runbook</p>
                <p className="text-blue-400">{investigation.runbookTitle}</p>
              </div>
            )}
            {investigation.impactSummary && (
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Impact</p>
                <p className="text-gray-300 text-sm">{investigation.impactSummary}</p>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">AI Investigation</h2>
          <div className="bg-gray-900 border border-dashed border-gray-700 rounded-lg p-6 text-center">
            <p className="text-gray-500 text-sm">
              {incident.status === "firing"
                ? "Investigation in progress…"
                : "No investigation data available."}
            </p>
          </div>
        </section>
      )}

      <section>
        <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Timeline</h2>
        {events.length === 0 ? (
          <p className="text-gray-600 text-sm">No events yet.</p>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div key={event.id} className="flex gap-4 items-start">
                <span className="text-lg shrink-0 mt-0.5">{EVENT_ICON[event.type] ?? "·"}</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {EVENT_LABEL[event.type] ?? event.type.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs text-gray-600">
                      {new Date(event.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  {event.type !== "agent_update" && event.payload != null && (
                    <pre className="text-xs text-gray-500 mt-1 bg-gray-900 border border-gray-800 rounded p-2 overflow-auto max-h-32">
                      {JSON.stringify(event.payload as Record<string, unknown>, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {incident.rawPayload != null && (
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Raw Payload</h2>
          <pre className="text-xs text-gray-400 bg-gray-900 border border-gray-800 rounded-lg p-4 overflow-auto max-h-64">
            {JSON.stringify(incident.rawPayload as Record<string, unknown>, null, 2)}
          </pre>
        </section>
      )}
    </div>
  );
}
