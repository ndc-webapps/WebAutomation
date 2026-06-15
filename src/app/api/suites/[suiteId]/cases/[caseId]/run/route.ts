import { NextResponse } from "next/server";
import { addReport, getSuite, readObjects, readSettings, setRunResult } from "@/lib/storage";
import { runFlow } from "@/lib/runner";
import { buildRunRecord } from "@/lib/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 800;

type RouteContext = {
  params: Promise<{ suiteId: string; caseId: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const { suiteId, caseId } = await context.params;
  const suite = await getSuite(suiteId);
  const testCase = suite?.testCases.find((item) => item.id === caseId);

  if (!suite || !testCase) {
    return NextResponse.json({ error: "Test case not found." }, { status: 404 });
  }

  const [objects, settings] = await Promise.all([readObjects(), readSettings()]);
  const result = await runFlow(testCase, { objects, settings, generateReport: true });
  await setRunResult(caseId, result, suiteId);
  await addReport(buildRunRecord(result, suite, testCase));

  return NextResponse.json({ result });
}
