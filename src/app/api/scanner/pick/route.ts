import { NextResponse } from "next/server";
import { pickElement } from "@/lib/scanner";
import { normalizeNavigationUrl } from "@/lib/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const result = await pickElement(url);
    return NextResponse.json({ result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Element picker failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
