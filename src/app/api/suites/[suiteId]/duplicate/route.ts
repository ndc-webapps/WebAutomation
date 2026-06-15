import { NextResponse } from "next/server";
import { duplicateSuite } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ suiteId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { suiteId } = await context.params;
  const suite = await duplicateSuite(suiteId);
  if (!suite) {
    return NextResponse.json({ error: "Test suite not found." }, { status: 404 });
  }
  return NextResponse.json({ suite }, { status: 201 });
}
