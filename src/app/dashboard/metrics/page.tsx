import { db } from "@/lib/db";
import { incidents } from "@/lib/db/schema";
import { sql, and, gte, isNotNull } from "drizzle-orm";

async function getMetrics() {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [
    totals,
    mttrResult,
    bySource,
    bySeverity,
    byDay,
  ] = await Promise.all([
    // Total counts by status
    db
      .select({
        status: incidents.status,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(incidents)
      .groupBy(incidents.status),

    // MTTR in minutes (resolved incidents only)
    db
      .select({
        avgMinutes: sql<number>`
          cast(avg(extract(epoch from (resolved_at - started_at)) / 60) as int)
        `,
        minMinutes: sql<number>`
          cast(min(extract(epoch from (resolved_at - started_at)) / 60) as int)
        `,
        maxMinutes: sql<number>`
          cast(max(extract(epoch from (resolved_at - started_at)) / 60) as int)
        `,
      })
      .from(incidents)
      .where(isNotNull(incidents.resolvedAt)),

    // Breakdown by source (last 30 days)
    db
      .select({
        source: incidents.alertSource,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(incidents)
      .where(gte(incidents.startedAt, thirtyDaysAgo))
      .groupBy(incidents.alertSource)
      .orderBy(sql`count(*) desc`),

    // Breakdown by severity (last 30 days)
    db
      .select({
        severity: incidents.severity,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(incidents)
      .where(gte(incidents.startedAt, thirtyDaysAgo))
      .groupBy(incidents.severity)
      .orderBy(sql`count(*) desc`),

    // Incidents per day (last 14 days)
    db
      .select({
        day: sql<string>`to_char(started_at, 'Mon DD')`,
        date: sql<string>`cast(date_trunc('day', started_at) as text)`,
        count: sql<number>`cast(count(*) as int)`,
        resolved: sql<number>`cast(sum(case when status = 'resolved' then 1 else 0 end) as int)`,
      })
      .from(incidents)
      .where(gte(incidents.startedAt, new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)))
      .groupBy(sql`date_trunc('day', started_at)`, sql`to_char(started_at, 'Mon DD')`)
      .orderBy(sql`date_trunc('day', started_at)`),
  ]);

  const totalMap = Object.fromEntries(totals.map((r) => [r.status, r.count]));
  const total = totals.reduce((s, r) => s + r.count, 0);
  const mttr = mttrResult[0];

  return { totalMap, total, mttr, bySource, bySeverity, byDay };
}

function formatDuration(mins: number | null) {
  if (mins == null || isNaN(mins)) return "—";
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

const SEVERITY_COLOR: Record<string, string> = {
  p1: "bg-red-500",
  p2: "bg-orange-500",
  p3: "bg-yellow-500",
  unknown: "bg-gray-500",
};

const SOURCE_COLOR = [
  "bg-blue-500",
  "bg-purple-500",
  "bg-cyan-500",
  "bg-pink-500",
  "bg-green-500",
];

export default async function MetricsPage() {
  const { totalMap, total, mttr, bySource, bySeverity, byDay } = await getMetrics();

  const maxDayCount = Math.max(...byDay.map((d) => d.count), 1);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Metrics</h1>
        <p className="text-gray-500 text-sm mt-1">Last 30 days unless noted</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total incidents" value={String(total)} />
        <StatCard label="Currently firing" value={String(totalMap["firing"] ?? 0)} highlight={!!totalMap["firing"]} />
        <StatCard label="Resolved" value={String(totalMap["resolved"] ?? 0)} />
        <StatCard label="Avg MTTR" value={formatDuration(mttr?.avgMinutes ?? null)} />
      </div>

      {/* MTTR detail */}
      {mttr?.avgMinutes != null && (
        <section className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Time to Resolve</h2>
          <div className="grid grid-cols-3 gap-6 text-center">
            <div>
              <p className="text-2xl font-bold">{formatDuration(mttr.avgMinutes)}</p>
              <p className="text-xs text-gray-500 mt-1">Average</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{formatDuration(mttr.minMinutes)}</p>
              <p className="text-xs text-gray-500 mt-1">Fastest</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{formatDuration(mttr.maxMinutes)}</p>
              <p className="text-xs text-gray-500 mt-1">Slowest</p>
            </div>
          </div>
        </section>
      )}

      {/* Incidents per day bar chart */}
      {byDay.length > 0 && (
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Incidents — Last 14 Days</h2>
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
            <div className="flex items-end gap-2 h-32">
              {byDay.map((d) => (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs text-gray-500">{d.count}</span>
                  <div className="w-full flex flex-col-reverse gap-px">
                    <div
                      className="w-full bg-blue-500 rounded-sm"
                      style={{ height: `${Math.round((d.count / maxDayCount) * 96)}px` }}
                    />
                  </div>
                  <span className="text-xs text-gray-600 whitespace-nowrap">{d.day}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* By source */}
        {bySource.length > 0 && (
          <section className="bg-gray-900 border border-gray-800 rounded-lg p-6">
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">By Source</h2>
            <div className="space-y-3">
              {bySource.map((s, i) => {
                const pct = Math.round((s.count / (bySource.reduce((a, b) => a + b.count, 0))) * 100);
                return (
                  <div key={s.source}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="capitalize">{s.source}</span>
                      <span className="text-gray-500">{s.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${SOURCE_COLOR[i % SOURCE_COLOR.length]}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* By severity */}
        {bySeverity.length > 0 && (
          <section className="bg-gray-900 border border-gray-800 rounded-lg p-6">
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">By Severity</h2>
            <div className="space-y-3">
              {bySeverity.map((s) => {
                const pct = Math.round((s.count / (bySeverity.reduce((a, b) => a + b.count, 0))) * 100);
                return (
                  <div key={s.severity}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="uppercase font-medium">{s.severity}</span>
                      <span className="text-gray-500">{s.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${SEVERITY_COLOR[s.severity] ?? "bg-gray-500"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
      <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${highlight ? "text-red-400" : "text-white"}`}>{value}</p>
    </div>
  );
}
