import { NextResponse } from "next/server";
import { addReport, getSuite, readObjects, readSettings, setRunResult } from "@/lib/storage";
import { runFlow } from "@/lib/runner";
import { buildRunRecord } from "@/lib/report";
import { RunRecord } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 800;

type RouteContext = { params: Promise<{ suiteId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { suiteId } = await context.params;
  const suite = await getSuite(suiteId);

  if (!suite) {
    return NextResponse.json({ error: "Test suite not found." }, { status: 404 });
  }

  const [objects, settings] = await Promise.all([readObjects(), readSettings()]);
  const records: RunRecord[] = [];

  for (const testCase of suite.testCases) {
    const result = await runFlow(testCase, { objects, settings, generateReport: true });
    await setRunResult(testCase.id, result, suiteId);
    const record = buildRunRecord(result, suite, testCase);
    await addReport(record);
    records.push(record);
  }

  return NextResponse.json({ records });
}
