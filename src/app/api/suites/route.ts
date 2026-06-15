import { NextResponse } from "next/server";
import { createSuite, readSuites } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const suites = await readSuites();
  return NextResponse.json({ suites });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const suite = await createSuite(body);
  return NextResponse.json({ suite }, { status: 201 });
}
