import { NextResponse } from "next/server";
import { deleteSuite, getSuite, updateSuite } from "@/lib/storage";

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

  return NextResponse.json({ suite });
}

export async function PUT(request: Request, context: RouteContext) {
  const { suiteId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const suite = await updateSuite(suiteId, body);

  if (!suite) {
    return NextResponse.json({ error: "Test suite not found." }, { status: 404 });
  }

  return NextResponse.json({ suite });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { suiteId } = await context.params;
  const deleted = await deleteSuite(suiteId);

  if (!deleted) {
    return NextResponse.json({ error: "Test suite not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
