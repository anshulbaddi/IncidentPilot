"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function FeedbackButtons({
  incidentId,
  current,
}: {
  incidentId: string;
  current: string | null;
}) {
  const [selected, setSelected] = useState<"up" | "down" | null>(
    current === "up" || current === "down" ? current : null
  );
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(value: "up" | "down") {
    if (loading) return;
    setLoading(true);
    setSelected(value);
    await fetch(`/api/incidents/${incidentId}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feedback: value }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500">Was this accurate?</span>
      <button
        onClick={() => submit("up")}
        disabled={loading}
        className={`px-2 py-1 rounded text-sm transition-colors ${
          selected === "up"
            ? "bg-green-500/20 text-green-400 border border-green-500/40"
            : "text-gray-500 hover:text-green-400 border border-transparent hover:border-green-500/30"
        }`}
      >
        👍
      </button>
      <button
        onClick={() => submit("down")}
        disabled={loading}
        className={`px-2 py-1 rounded text-sm transition-colors ${
          selected === "down"
            ? "bg-red-500/20 text-red-400 border border-red-500/40"
            : "text-gray-500 hover:text-red-400 border border-transparent hover:border-red-500/30"
        }`}
      >
        👎
      </button>
    </div>
  );
}
