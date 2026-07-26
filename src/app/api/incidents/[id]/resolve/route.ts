import { NextRequest, NextResponse, after } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { incidents, incidentEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { schedulePostmortem } from "@/lib/queue";

export const maxDuration = 300;

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const [incident] = await db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
  if (!incident) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (incident.status === "resolved") {
    return NextResponse.json({ alreadyResolved: true }, { status: 200 });
  }

  await db
    .update(incidents)
    .set({ status: "resolved", resolvedAt: new Date(), updatedAt: new Date() })
    .where(eq(incidents.id, id));

  await db.insert(incidentEvents).values({
    incidentId: id,
    type: "resolved",
    payload: { resolvedBy: userId, method: "manual" },
  });

  after(async () => {
    try {
      await schedulePostmortem(id);
    } catch (err) {
      console.error("[postmortem] generation failed:", err);
    }
  });

  return NextResponse.json({ resolved: true, incidentId: id }, { status: 200 });
}
