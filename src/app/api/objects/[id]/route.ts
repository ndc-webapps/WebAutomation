import { NextResponse } from "next/server";
import { deleteObject, updateObject } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const object = await updateObject(id, body);
  if (!object) {
    return NextResponse.json({ error: "Object not found." }, { status: 404 });
  }
  return NextResponse.json({ object });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const deleted = await deleteObject(id);
  if (!deleted) {
    return NextResponse.json({ error: "Object not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
