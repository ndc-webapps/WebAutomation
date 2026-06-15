import { NextResponse } from "next/server";
import { duplicateTestCase } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ suiteId: string; caseId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { suiteId, caseId } = await context.params;
  const testCase = await duplicateTestCase(suiteId, caseId);
  if (!testCase) {
    return NextResponse.json({ error: "Test case not found." }, { status: 404 });
  }
  return NextResponse.json({ testCase }, { status: 201 });
}
