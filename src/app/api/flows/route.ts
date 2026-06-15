import { NextResponse } from "next/server";
import { createFlow, readFlows } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const flows = await readFlows();
  return NextResponse.json({ flows });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const flow = await createFlow(body);
  return NextResponse.json({ flow }, { status: 201 });
}
