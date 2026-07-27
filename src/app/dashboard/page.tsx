import { db } from "@/lib/db";
import { incidents } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import Link from "next/link";
import BulkResolveButton from "./bulk-resolve-button";
import AutoRefresh from "./auto-refresh";

const SEVERITY_COLOR: Record<string, string> = {
  p1: "bg-red-500/20 text-red-400 border-red-500/30",
  p2: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  p3: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  unknown: "bg-gray-500/20 text-gray-400 border-gray-500/30",
};

const STATUS_COLOR: Record<string, string> = {
  firing: "bg-red-500/20 text-red-400",
  investigating: "bg-yellow-500/20 text-yellow-400",
  resolved: "bg-green-500/20 text-green-400",
};

function formatDuration(start: Date, end?: Date | null) {
  const ms = (end ?? new Date()).getTime() - start.getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export default async function DashboardPage() {
  const allIncidents = await db
    .select()
    .from(incidents)
    .orderBy(desc(incidents.startedAt))
    .limit(50);

  const firing = allIncidents.filter((i) => i.status === "firing");
  const resolved = allIncidents.filter((i) => i.status === "resolved");

  return (
    <div className="space-y-8">
      <AutoRefresh intervalMs={10000} />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Incidents</h1>
        <div className="flex gap-4 text-sm">
          <span className="text-red-400 font-medium">{firing.length} firing</span>
          <span className="text-gray-500">{resolved.length} resolved</span>
        </div>
      </div>

      {firing.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider">Active</h2>
            <BulkResolveButton count={firing.length} />
          </div>
          <div className="space-y-2">
            {firing.map((incident) => (
              <IncidentRow key={incident.id} incident={incident} />
            ))}
          </div>
        </section>
      )}

      {allIncidents.length === 0 && (
        <div className="text-center py-20 text-gray-600">
          <p className="text-4xl mb-4">✅</p>
          <p className="text-lg font-medium text-gray-400">No incidents</p>
          <p className="text-sm mt-1">Send a test webhook to <code className="bg-gray-800 px-1 rounded">/api/alerts/in?source=custom</code></p>
        </div>
      )}

      {resolved.length > 0 && (
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Resolved</h2>
          <div className="space-y-2">
            {resolved.map((incident) => (
              <IncidentRow key={incident.id} incident={incident} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function IncidentRow({ incident }: { incident: typeof incidents.$inferSelect }) {
  return (
    <Link
      href={`/dashboard/incidents/${incident.id}`}
      className="flex items-center gap-4 p-4 rounded-lg border border-gray-800 bg-gray-900 hover:border-gray-700 hover:bg-gray-800/50 transition-all group"
    >
      <span className={`text-xs font-bold px-2 py-0.5 rounded border uppercase ${SEVERITY_COLOR[incident.severity]}`}>
        {incident.severity}
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate group-hover:text-white">{incident.title}</p>
        <p className="text-xs text-gray-500 mt-0.5">
          {incident.alertSource} · started {new Date(incident.startedAt).toLocaleString()}
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-xs text-gray-500">
          {formatDuration(new Date(incident.startedAt), incident.resolvedAt ? new Date(incident.resolvedAt) : null)}
        </span>
        <span className={`text-xs px-2 py-0.5 rounded uppercase font-medium ${STATUS_COLOR[incident.status]}`}>
          {incident.status}
        </span>
      </div>
    </Link>
  );
}
