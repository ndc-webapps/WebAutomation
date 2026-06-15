import { RunRecord, RunResult, TestCase, TestSuite } from "@/lib/types";

export function buildRunRecord(result: RunResult, suite: TestSuite, testCase: TestCase): RunRecord {
  const steps = result.stepResults ?? [];
  return {
    ...result,
    id: crypto.randomUUID(),
    caseId: testCase.id,
    caseName: testCase.name,
    suiteId: suite.id,
    suiteName: suite.name,
    totalSteps: testCase.steps.length,
    passedSteps: steps.filter((step) => step.status === "passed").length,
    failedSteps: steps.filter((step) => step.status === "failed").length,
    skippedSteps: steps.filter((step) => step.status === "skipped").length,
  };
}
