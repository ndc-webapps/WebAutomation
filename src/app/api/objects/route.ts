import { NextResponse } from "next/server";
import { createObject, readObjects } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const objects = await readObjects();
  return NextResponse.json({ objects });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const object = await createObject(body);
  return NextResponse.json({ object }, { status: 201 });
}
