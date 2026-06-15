import { NextResponse } from "next/server";
import { getFlow, setRunResult } from "@/lib/storage";
import { runFlow } from "@/lib/runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const flow = await getFlow(id);

  if (!flow) {
    return NextResponse.json({ error: "Flow not found." }, { status: 404 });
  }

  const result = await runFlow(flow);
  await setRunResult(id, result);

  return NextResponse.json({ result });
}
