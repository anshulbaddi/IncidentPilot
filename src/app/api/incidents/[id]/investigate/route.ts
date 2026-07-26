import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { incidents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { runInvestigation } from "@/lib/agents/orchestrator";

export const maxDuration = 300;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const [incident] = await db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  if (incident.status === "resolved") {
    return NextResponse.json({ skipped: true, reason: "Incident already resolved" }, { status: 200 });
  }

  await runInvestigation(incident);

  return NextResponse.json({ ok: true, incidentId: id }, { status: 200 });
}
