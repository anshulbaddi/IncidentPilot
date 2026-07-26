import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { incidents } from "@/lib/db/schema";
import { ne } from "drizzle-orm";

export async function POST() {
  await db
    .update(incidents)
    .set({ status: "resolved", resolvedAt: new Date(), updatedAt: new Date() })
    .where(ne(incidents.status, "resolved"));

  return NextResponse.json({ ok: true });
}
