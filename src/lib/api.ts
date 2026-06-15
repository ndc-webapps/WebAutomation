import {
  AppSettings,
  AutomationStep,
  RunRecord,
  RunResult,
  ScannedElement,
  ScannerResult,
  TestCase,
  TestSuite,
  WebObject,
} from "@/lib/types";

type ApiPayload = { error?: string; [key: string]: unknown };

export async function parseApiResponse<T extends ApiPayload>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const payload = (await response.json()) as T;
    if (!response.ok) {
      throw new Error(payload.error || `Request failed with status ${response.status}.`);
    }
    return payload;
  }

  const text = await response.text();
  const message =
    text
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 280) || `Request returned non-JSON response with status ${response.status}.`;

  throw new Error(message);
}

async function send<T extends ApiPayload>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  return parseApiResponse<T>(response);
}

export const api = {
  // suites + cases
  listSuites: () => send<{ suites: TestSuite[] }>("/api/suites"),
  createSuite: (body: Partial<TestSuite>) =>
    send<{ suite: TestSuite }>("/api/suites", { method: "POST", body: JSON.stringify(body) }),
  updateSuite: (id: string, body: TestSuite) =>
    send<{ suite: TestSuite }>(`/api/suites/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteSuite: (id: string) => send<{ ok: boolean }>(`/api/suites/${id}`, { method: "DELETE" }),
  duplicateSuite: (id: string) => send<{ suite: TestSuite }>(`/api/suites/${id}/duplicate`, { method: "POST" }),
  runSuite: (id: string) => send<{ records: RunRecord[] }>(`/api/suites/${id}/run`, { method: "POST" }),
  createCase: (suiteId: string, body: Partial<TestCase>) =>
    send<{ testCase: TestCase }>(`/api/suites/${suiteId}/cases`, { method: "POST", body: JSON.stringify(body) }),
  deleteCase: (suiteId: string, caseId: string) =>
    send<{ ok: boolean }>(`/api/suites/${suiteId}/cases/${caseId}`, { method: "DELETE" }),
  duplicateCase: (suiteId: string, caseId: string) =>
    send<{ testCase: TestCase }>(`/api/suites/${suiteId}/cases/${caseId}/duplicate`, { method: "POST" }),
  runCase: (suiteId: string, caseId: string) =>
    send<{ result: RunResult }>(`/api/suites/${suiteId}/cases/${caseId}/run`, { method: "POST" }),
  runFlow: (flow: { id?: string; name?: string; steps: AutomationStep[] }) =>
    send<{ result: RunResult }>("/api/run", { method: "POST", body: JSON.stringify({ flow }) }),
  exportCase: (suiteId: string, caseId: string) =>
    send<{ code: string }>(`/api/suites/${suiteId}/cases/${caseId}/export`),

  // objects
  listObjects: () => send<{ objects: WebObject[] }>("/api/objects"),
  createObject: (body: Partial<WebObject>) =>
    send<{ object: WebObject }>("/api/objects", { method: "POST", body: JSON.stringify(body) }),
  updateObject: (id: string, body: Partial<WebObject>) =>
    send<{ object: WebObject }>(`/api/objects/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteObject: (id: string) => send<{ ok: boolean }>(`/api/objects/${id}`, { method: "DELETE" }),

  // reports
  listReports: () => send<{ reports: RunRecord[] }>("/api/reports"),
  clearReports: () => send<{ ok: boolean }>("/api/reports", { method: "DELETE" }),

  // settings
  getSettings: () => send<{ settings: AppSettings }>("/api/settings"),
  saveSettings: (body: Partial<AppSettings>) =>
    send<{ settings: AppSettings }>("/api/settings", { method: "PUT", body: JSON.stringify(body) }),

  // scanner + recorder
  scanList: (url: string) =>
    send<{ result: ScannerResult }>("/api/scanner", { method: "POST", body: JSON.stringify({ url }) }),
  scanPick: (url: string) =>
    send<{ result: ScannerResult & { element: ScannedElement } }>("/api/scanner/pick", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
  record: (url: string) =>
    send<{ steps: AutomationStep[] }>("/api/recorder", { method: "POST", body: JSON.stringify({ url }) }),
};
