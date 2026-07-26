"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function BulkResolveButton({ count }: { count: number }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleClick() {
    if (!confirm(`Resolve all ${count} active incidents?`)) return;
    setLoading(true);
    await fetch("/api/incidents/bulk-resolve", { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="text-sm px-3 py-1.5 rounded-lg border border-gray-700 text-gray-400 hover:border-gray-500 hover:text-white transition-colors disabled:opacity-40"
    >
      {loading ? "Resolving…" : `Resolve all (${count})`}
    </button>
  );
}
