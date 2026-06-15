import { NextResponse } from "next/server";
import { clearReports, readReports } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const reports = await readReports();
  return NextResponse.json({ reports });
}

export async function DELETE() {
  await clearReports();
  return NextResponse.json({ ok: true });
}
