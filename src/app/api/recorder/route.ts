import { NextResponse } from "next/server";
import { recordSession } from "@/lib/recorder";
import { normalizeNavigationUrl } from "@/lib/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 800;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";

  let url: string;
  try {
    url = normalizeNavigationUrl(rawUrl);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Enter a valid URL.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const steps = await recordSession(url);
    return NextResponse.json({ steps });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Recorder failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
