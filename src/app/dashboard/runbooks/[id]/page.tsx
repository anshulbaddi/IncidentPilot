"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";

type Runbook = {
  id: string;
  title: string;
  content: string;
  tags: string[] | null;
  createdAt: string;
  updatedAt: string;
};

export default function RunbookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [runbook, setRunbook] = useState<Runbook | null>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch(`/api/runbooks/${id}`)
      .then((r) => r.json())
      .then((data: Runbook) => {
        setRunbook(data);
        setTitle(data.title);
        setContent(data.content);
        setTagsInput((data.tags ?? []).join(", "));
      });
  }, [id]);

  async function handleSave() {
    setSaving(true);
    const tags = tagsInput.split(",").map((t) => t.trim()).filter(Boolean);
    const res = await fetch(`/api/runbooks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content, tags }),
    });
    if (res.ok) {
      const updated: Runbook = await res.json();
      setRunbook(updated);
      setEditing(false);
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (!confirm("Delete this runbook?")) return;
    setDeleting(true);
    await fetch(`/api/runbooks/${id}`, { method: "DELETE" });
    router.push("/dashboard/runbooks");
    router.refresh();
  }

  if (!runbook) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-5 h-5 border-2 border-gray-600 border-t-red-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/runbooks" className="text-gray-500 hover:text-white">
            ← back
          </Link>
          {!editing && <h1 className="text-2xl font-bold">{runbook.title}</h1>}
        </div>
        <div className="flex gap-2">
          {editing ? (
            <>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {saving ? "Saving…" : "Save"}
              </button>
              <button
                onClick={() => setEditing(false)}
                className="px-4 py-1.5 border border-gray-700 hover:border-gray-600 text-gray-400 hover:text-white text-sm font-medium rounded-lg transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setEditing(true)}
                className="px-4 py-1.5 border border-gray-700 hover:border-gray-600 text-gray-400 hover:text-white text-sm font-medium rounded-lg transition-colors"
              >
                Edit
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-1.5 border border-red-900 hover:border-red-700 text-red-500 hover:text-red-400 text-sm font-medium rounded-lg transition-colors"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {editing ? (
        <div className="space-y-4">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white text-xl font-bold focus:outline-none focus:border-red-500 transition-colors"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={22}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-red-500 transition-colors resize-y"
          />
          <div>
            <label className="block text-xs text-gray-500 mb-1">Tags (comma separated)</label>
            <input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-red-500 transition-colors"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(runbook.tags ?? []).map((tag) => (
              <span
                key={tag}
                className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700"
              >
                {tag}
              </span>
            ))}
            <span className="text-xs text-gray-600 ml-auto">
              Updated {new Date(runbook.updatedAt).toLocaleDateString()}
            </span>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
            <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
              {runbook.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
