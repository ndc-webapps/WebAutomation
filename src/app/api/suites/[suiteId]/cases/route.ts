import { NextResponse } from "next/server";
import { createTestCase, getSuite } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ suiteId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { suiteId } = await context.params;
  const suite = await getSuite(suiteId);

  if (!suite) {
    return NextResponse.json({ error: "Test suite not found." }, { status: 404 });
  }

  return NextResponse.json({ testCases: suite.testCases });
}

export async function POST(request: Request, context: RouteContext) {
  const { suiteId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const testCase = await createTestCase(suiteId, body);

  if (!testCase) {
    return NextResponse.json({ error: "Test suite not found." }, { status: 404 });
  }

  return NextResponse.json({ testCase }, { status: 201 });
}
