import { NextResponse } from "next/server";
import { deleteTestCase, getTestCase, updateTestCase } from "@/lib/storage";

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

  return NextResponse.json({ testCase });
}

export async function PUT(request: Request, context: RouteContext) {
  const { suiteId, caseId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const testCase = await updateTestCase(caseId, body, suiteId);

  if (!testCase) {
    return NextResponse.json({ error: "Test case not found." }, { status: 404 });
  }

  return NextResponse.json({ testCase });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { suiteId, caseId } = await context.params;
  const deleted = await deleteTestCase(caseId, suiteId);

  if (!deleted) {
    return NextResponse.json({ error: "Test case not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
