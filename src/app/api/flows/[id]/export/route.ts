import { NextResponse } from "next/server";
import { exportFlowToPlaywright } from "@/lib/exporter";
import { getFlow } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const flow = await getFlow(id);

  if (!flow) {
    return NextResponse.json({ error: "Flow not found." }, { status: 404 });
  }

  return NextResponse.json({ code: exportFlowToPlaywright(flow) });
}
