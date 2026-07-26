"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ResolveButton({ incidentId }: { incidentId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleResolve() {
    if (!confirm("Mark this incident as resolved? This will trigger postmortem generation.")) return;
    setLoading(true);
    await fetch(`/api/incidents/${incidentId}/resolve`, { method: "POST" });
    router.refresh();
    setLoading(false);
  }

  return (
    <button
      onClick={handleResolve}
      disabled={loading}
      className="px-4 py-2 bg-green-700 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
    >
      {loading ? "Resolving…" : "Mark Resolved"}
    </button>
  );
}
