import { NextResponse } from "next/server";
import { deleteFlow, getFlow, updateFlow } from "@/lib/storage";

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

  return NextResponse.json({ flow });
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const flow = await updateFlow(id, body);

  if (!flow) {
    return NextResponse.json({ error: "Flow not found." }, { status: 404 });
  }

  return NextResponse.json({ flow });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const deleted = await deleteFlow(id);

  if (!deleted) {
    return NextResponse.json({ error: "Flow not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
