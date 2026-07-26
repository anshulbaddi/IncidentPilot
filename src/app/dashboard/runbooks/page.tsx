import { db } from "@/lib/db";
import { runbooks } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import Link from "next/link";

export default async function RunbooksPage() {
  const all = await db.select().from(runbooks).orderBy(desc(runbooks.createdAt));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Runbooks</h1>
          <p className="text-sm text-gray-500 mt-1">
            The AI agent searches these during every investigation.
          </p>
        </div>
        <Link
          href="/dashboard/runbooks/new"
          className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          + Add Runbook
        </Link>
      </div>

      {all.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-gray-800 rounded-lg">
          <p className="text-4xl mb-4">📖</p>
          <p className="text-lg font-medium text-gray-400">No runbooks yet</p>
          <p className="text-sm text-gray-600 mt-1 mb-6">
            Add your first runbook so the AI agent can find relevant procedures during incidents.
          </p>
          <Link
            href="/dashboard/runbooks/new"
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Add your first runbook
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {all.map((rb) => (
            <Link
              key={rb.id}
              href={`/dashboard/runbooks/${rb.id}`}
              className="flex items-center gap-4 p-4 rounded-lg border border-gray-800 bg-gray-900 hover:border-gray-700 hover:bg-gray-800/50 transition-all group"
            >
              <span className="text-xl shrink-0">📖</span>
              <div className="flex-1 min-w-0">
                <p className="font-medium group-hover:text-white truncate">{rb.title}</p>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {rb.content.slice(0, 120)}…
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {rb.tags?.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700"
                  >
                    {tag}
                  </span>
                ))}
                <span className="text-xs text-gray-600">
                  {new Date(rb.createdAt).toLocaleDateString()}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
