import { NextResponse } from "next/server";
import { exportFlowToPlaywright } from "@/lib/exporter";
import { getTestCase } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ suiteId: string; caseId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { suiteId, caseId } = await context.params;
  const testCase = await getTestCase(caseId, suiteId);

  if (!testCase) {
    return NextResponse.json({ error: "Test case not found." }, { status: 404 });
  }

  return NextResponse.json({ code: exportFlowToPlaywright(testCase) });
}
