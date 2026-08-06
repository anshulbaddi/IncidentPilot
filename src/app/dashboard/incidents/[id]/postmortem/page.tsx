import { db } from "@/lib/db";
import { incidents, postmortems } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";

export default async function PostmortemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const [incident] = await db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
  if (!incident) notFound();

  const [postmortem] = await db
    .select()
    .from(postmortems)
    .where(eq(postmortems.incidentId, id))
    .limit(1);

  const duration = incident.resolvedAt
    ? Math.round(
        (new Date(incident.resolvedAt).getTime() - new Date(incident.startedAt).getTime()) / 60000
      )
    : null;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/dashboard/incidents/${id}`} className="text-gray-500 hover:text-white">
          ← back to incident
        </Link>
      </div>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Postmortem</h1>
          <p className="text-gray-500 text-sm mt-1">{incident.title}</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {duration != null && (
            <span className="text-gray-500">{duration}m duration</span>
          )}
          {postmortem && (
            <span className={`px-2 py-0.5 rounded text-xs font-medium uppercase ${
              postmortem.status === "final"
                ? "bg-green-500/20 text-green-400"
                : "bg-yellow-500/20 text-yellow-400"
            }`}>
              {postmortem.status}
            </span>
          )}
        </div>
      </div>

      {!postmortem ? (
        <div className="text-center py-20 border border-dashed border-gray-800 rounded-lg">
          <p className="text-4xl mb-4">📝</p>
          <p className="text-lg font-medium text-gray-400">Postmortem not generated yet</p>
          <p className="text-sm text-gray-600 mt-1">
            Resolve the incident to trigger automatic postmortem generation.
          </p>
        </div>
      ) : (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-8">
          <div className="prose prose-invert prose-sm max-w-none
            prose-headings:font-semibold prose-headings:text-white
            prose-h1:text-xl prose-h2:text-lg prose-h2:border-b prose-h2:border-gray-700 prose-h2:pb-1
            prose-p:text-gray-300 prose-p:leading-relaxed
            prose-strong:text-white
            prose-code:text-orange-300 prose-code:bg-gray-800 prose-code:px-1 prose-code:rounded prose-code:text-xs
            prose-pre:bg-gray-800 prose-pre:border prose-pre:border-gray-700
            prose-li:text-gray-300
            prose-table:text-sm prose-th:text-gray-400 prose-td:text-gray-300
            prose-hr:border-gray-700
            prose-a:text-blue-400">
            <ReactMarkdown>{postmortem.contentMd}</ReactMarkdown>
          </div>
        </div>
      )}

      {postmortem && (
        <p className="text-xs text-gray-600">
          Generated {new Date(postmortem.createdAt).toLocaleString()} · AI draft — review and edit before sharing
        </p>
      )}
    </div>
  );
}
