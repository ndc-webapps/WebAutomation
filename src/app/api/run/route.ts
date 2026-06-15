import { NextResponse } from "next/server";
import { readObjects, readSettings } from "@/lib/storage";
import { runFlow } from "@/lib/runner";
import { AutomationFlow } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 800;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const flow = body.flow as AutomationFlow | undefined;

  if (!flow || !Array.isArray(flow.steps) || flow.steps.length === 0) {
    return NextResponse.json({ error: "Provide a flow with at least one step." }, { status: 400 });
  }

  const [objects, settings] = await Promise.all([readObjects(), readSettings()]);
  const result = await runFlow(
    { id: flow.id ?? "adhoc", name: flow.name ?? "Ad-hoc run", createdAt: "", updatedAt: "", steps: flow.steps },
    { objects, settings },
  );
  return NextResponse.json({ result });
}
