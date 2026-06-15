import { promises as fs } from "fs";
import path from "path";
import {
  AppSettings,
  AutomationFlow,
  RunRecord,
  RunResult,
  TestCase,
  TestSuite,
  WebObject,
  defaultSettings,
} from "@/lib/types";

const dataDir = path.join(process.cwd(), "data");
const flowsPath = path.join(dataDir, "flows.json");
const suitesPath = path.join(dataDir, "suites.json");
const objectsPath = path.join(dataDir, "objects.json");
const reportsPath = path.join(dataDir, "reports.json");
const settingsPath = path.join(dataDir, "settings.json");
const migratedSuiteId = "imported-browser-automation-suite";

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  await fs.mkdir(dataDir, { recursive: true });
  if (!(await pathExists(filePath))) {
    return fallback;
  }
  const content = await fs.readFile(filePath, "utf8");
  if (!content.trim()) {
    return fallback;
  }
  try {
    return JSON.parse(content) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile(filePath: string, value: unknown) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function pathExists(filePath: string) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function normalizeCase(testCase: TestCase, suiteId: string): TestCase {
  const now = new Date().toISOString();

  return {
    ...testCase,
    suiteId,
    name: testCase.name?.trim() || "Untitled test case",
    description: testCase.description ?? "",
    createdAt: testCase.createdAt ?? now,
    updatedAt: testCase.updatedAt ?? now,
    steps: testCase.steps ?? [],
  };
}

function normalizeSuite(suite: TestSuite): TestSuite {
  const now = new Date().toISOString();

  return {
    ...suite,
    name: suite.name?.trim() || "Untitled test suite",
    description: suite.description ?? "",
    createdAt: suite.createdAt ?? now,
    updatedAt: suite.updatedAt ?? now,
    testCases: (suite.testCases ?? []).map((testCase) => normalizeCase(testCase, suite.id)),
  };
}

function parseFlowList(content: string): AutomationFlow[] {
  if (!content.trim()) {
    return [];
  }

  const parsed = JSON.parse(content) as unknown;

  if (Array.isArray(parsed)) {
    return parsed as AutomationFlow[];
  }

  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { flows?: unknown }).flows)) {
    return (parsed as { flows: AutomationFlow[] }).flows;
  }

  return [];
}

function parseSuiteList(content: string): TestSuite[] {
  if (!content.trim()) {
    return [];
  }

  const parsed = JSON.parse(content) as unknown;

  if (Array.isArray(parsed)) {
    return parsed.map((suite) => normalizeSuite(suite as TestSuite));
  }

  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { suites?: unknown }).suites)) {
    return (parsed as { suites: TestSuite[] }).suites.map(normalizeSuite);
  }

  return [];
}

async function readLegacyFlows() {
  if (!(await pathExists(flowsPath))) {
    return [];
  }

  const content = await fs.readFile(flowsPath, "utf8");
  return parseFlowList(content);
}

async function ensureStore() {
  await fs.mkdir(dataDir, { recursive: true });

  if (await pathExists(suitesPath)) {
    return;
  }

  const flows = await readLegacyFlows();
  const now = new Date().toISOString();
  const suites: TestSuite[] = flows.length
    ? [
        {
          id: migratedSuiteId,
          name: "Browser Automation Suite",
          description: "Migrated test cases from the original flow library.",
          createdAt: flows.reduce((oldest, flow) => (flow.createdAt < oldest ? flow.createdAt : oldest), flows[0].createdAt),
          updatedAt: now,
          testCases: flows.map((flow) => normalizeCase(flow, migratedSuiteId)),
        },
      ]
    : [
        {
          id: migratedSuiteId,
          name: "Browser Automation Suite",
          description: "Create test cases and store their automation steps here.",
          createdAt: now,
          updatedAt: now,
          testCases: [],
        },
      ];

  await fs.writeFile(suitesPath, `${JSON.stringify(suites.map(normalizeSuite), null, 2)}\n`, "utf8");
}

export async function readSuites(): Promise<TestSuite[]> {
  await ensureStore();
  const content = await fs.readFile(suitesPath, "utf8");
  return parseSuiteList(content);
}

export async function writeSuites(suites: TestSuite[]) {
  await ensureStore();
  await fs.writeFile(suitesPath, `${JSON.stringify(suites.map(normalizeSuite), null, 2)}\n`, "utf8");
}

export async function getSuite(suiteId: string) {
  const suites = await readSuites();
  return suites.find((suite) => suite.id === suiteId);
}

export async function createSuite(input: Partial<TestSuite>) {
  const now = new Date().toISOString();
  const suite = normalizeSuite({
    id: input.id ?? crypto.randomUUID(),
    name: input.name?.trim() || "New test suite",
    description: input.description?.trim() || "Group related QA automation cases.",
    createdAt: input.createdAt ?? now,
    updatedAt: now,
    testCases: input.testCases ?? [],
  });

  const suites = await readSuites();
  suites.unshift(suite);
  await writeSuites(suites);
  return suite;
}

export async function updateSuite(suiteId: string, input: Partial<TestSuite>) {
  const suites = await readSuites();
  const index = suites.findIndex((suite) => suite.id === suiteId);

  if (index === -1) {
    return null;
  }

  const next = normalizeSuite({
    ...suites[index],
    ...input,
    id: suiteId,
    testCases: input.testCases ?? suites[index].testCases,
    updatedAt: new Date().toISOString(),
  });

  suites[index] = next;
  await writeSuites(suites);
  return next;
}

export async function deleteSuite(suiteId: string) {
  const suites = await readSuites();
  const next = suites.filter((suite) => suite.id !== suiteId);
  await writeSuites(next);
  return next.length !== suites.length;
}

export async function createTestCase(suiteId: string, input: Partial<TestCase>) {
  const suites = await readSuites();
  const suiteIndex = suites.findIndex((suite) => suite.id === suiteId);

  if (suiteIndex === -1) {
    return null;
  }

  const now = new Date().toISOString();
  const testCase = normalizeCase(
    {
      id: input.id ?? crypto.randomUUID(),
      suiteId,
      name: input.name?.trim() || "New test case",
      description: input.description?.trim() || "Describe what this test case validates.",
      steps: input.steps ?? [],
      createdAt: input.createdAt ?? now,
      updatedAt: now,
      lastRun: input.lastRun,
    },
    suiteId,
  );

  suites[suiteIndex] = {
    ...suites[suiteIndex],
    updatedAt: now,
    testCases: [testCase, ...suites[suiteIndex].testCases],
  };

  await writeSuites(suites);
  return testCase;
}

export async function getTestCase(caseId: string, suiteId?: string) {
  const suites = await readSuites();
  for (const suite of suites) {
    if (suiteId && suite.id !== suiteId) {
      continue;
    }

    const testCase = suite.testCases.find((item) => item.id === caseId);
    if (testCase) {
      return testCase;
    }
  }

  return undefined;
}

export async function updateTestCase(caseId: string, input: Partial<TestCase>, suiteId?: string) {
  const suites = await readSuites();
  let updated: TestCase | null = null;

  const nextSuites = suites.map((suite) => {
    if (suiteId && suite.id !== suiteId) {
      return suite;
    }

    let changed = false;
    const testCases = suite.testCases.map((testCase) => {
      if (testCase.id !== caseId) {
        return testCase;
      }

      changed = true;
      updated = normalizeCase(
        {
          ...testCase,
          ...input,
          id: caseId,
          suiteId: suite.id,
          updatedAt: new Date().toISOString(),
        },
        suite.id,
      );
      return updated;
    });

    return changed ? { ...suite, updatedAt: new Date().toISOString(), testCases } : suite;
  });

  if (!updated) {
    return null;
  }

  await writeSuites(nextSuites);
  return updated;
}

export async function deleteTestCase(caseId: string, suiteId?: string) {
  const suites = await readSuites();
  let deleted = false;

  const nextSuites = suites.map((suite) => {
    if (suiteId && suite.id !== suiteId) {
      return suite;
    }

    const testCases = suite.testCases.filter((testCase) => testCase.id !== caseId);
    if (testCases.length !== suite.testCases.length) {
      deleted = true;
      return { ...suite, updatedAt: new Date().toISOString(), testCases };
    }

    return suite;
  });

  if (deleted) {
    await writeSuites(nextSuites);
  }

  return deleted;
}

export async function setRunResult(id: string, result: RunResult, suiteId?: string) {
  return updateTestCase(id, { lastRun: result }, suiteId);
}

function flattenSuites(suites: TestSuite[]): AutomationFlow[] {
  return suites.flatMap((suite) => suite.testCases.map((testCase) => normalizeCase(testCase, suite.id)));
}

export async function readFlows(): Promise<AutomationFlow[]> {
  return flattenSuites(await readSuites());
}

export async function writeFlows(flows: AutomationFlow[]) {
  const suites = await readSuites();
  const suite = suites[0] ?? (await createSuite({ name: "Browser Automation Suite" }));
  const suiteId = suite.id;
  const nextSuites = suites.length ? suites : [suite];
  nextSuites[0] = {
    ...nextSuites[0],
    updatedAt: new Date().toISOString(),
    testCases: flows.map((flow) => normalizeCase(flow, suiteId)),
  };
  await writeSuites(nextSuites);
}

export async function getFlow(id: string) {
  return getTestCase(id);
}

export async function createFlow(input: Partial<AutomationFlow>) {
  const suites = await readSuites();
  const suite = suites[0] ?? (await createSuite({ name: "Browser Automation Suite" }));
  const testCase = await createTestCase(suite.id, input);

  if (!testCase) {
    throw new Error("Could not create test case.");
  }

  return testCase;
}

export async function updateFlow(id: string, input: Partial<AutomationFlow>) {
  return updateTestCase(id, input);
}

export async function deleteFlow(id: string) {
  return deleteTestCase(id);
}

/* ------------------------------------------------------------------ */
/* Object repository                                                  */
/* ------------------------------------------------------------------ */

export async function readObjects(): Promise<WebObject[]> {
  const objects = await readJsonFile<WebObject[]>(objectsPath, []);
  return Array.isArray(objects) ? objects : [];
}

export async function writeObjects(objects: WebObject[]) {
  await writeJsonFile(objectsPath, objects);
}

export async function createObject(input: Partial<WebObject>): Promise<WebObject> {
  const now = new Date().toISOString();
  const object: WebObject = {
    id: input.id ?? crypto.randomUUID(),
    name: input.name?.trim() || "Unnamed object",
    page: input.page?.trim() || "General",
    url: input.url,
    category: input.category ?? "other",
    tagName: input.tagName ?? "div",
    bestLocator: input.bestLocator ?? { type: "css", value: "", strategy: "css" },
    alternates: input.alternates ?? [],
    properties: input.properties ?? {},
    screenshot: input.screenshot,
    createdAt: input.createdAt ?? now,
    lastScannedAt: input.lastScannedAt ?? now,
    usedByCaseIds: input.usedByCaseIds ?? [],
  };

  const objects = await readObjects();
  objects.unshift(object);
  await writeObjects(objects);
  return object;
}

export async function updateObject(id: string, input: Partial<WebObject>): Promise<WebObject | null> {
  const objects = await readObjects();
  const index = objects.findIndex((object) => object.id === id);
  if (index === -1) {
    return null;
  }
  const next: WebObject = { ...objects[index], ...input, id };
  objects[index] = next;
  await writeObjects(objects);
  return next;
}

export async function deleteObject(id: string): Promise<boolean> {
  const objects = await readObjects();
  const next = objects.filter((object) => object.id !== id);
  await writeObjects(next);
  return next.length !== objects.length;
}

/* ------------------------------------------------------------------ */
/* Reports / run history                                              */
/* ------------------------------------------------------------------ */

export async function readReports(): Promise<RunRecord[]> {
  const reports = await readJsonFile<RunRecord[]>(reportsPath, []);
  return Array.isArray(reports) ? reports : [];
}

export async function addReport(record: RunRecord): Promise<RunRecord> {
  const reports = await readReports();
  reports.unshift(record);
  await writeJsonFile(reportsPath, reports.slice(0, 200));
  return record;
}

export async function clearReports() {
  await writeJsonFile(reportsPath, []);
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */

type LegacyEnv = { id?: string; name?: string; baseUrl?: string; variables?: Record<string, string> };
type StoredSettings = Partial<AppSettings> & {
  environments?: LegacyEnv[];
  activeEnvironmentId?: string;
  variables?: Record<string, string>;
};

export async function readSettings(): Promise<AppSettings> {
  const stored = await readJsonFile<StoredSettings>(settingsPath, {});

  // Normalize environments; drop the old baseUrl field. Migrate a legacy flat
  // variable map into a single "Default" environment.
  let environments: AppSettings["environments"] = [];
  let activeEnvironmentId = stored.activeEnvironmentId;

  if (Array.isArray(stored.environments) && stored.environments.length) {
    environments = stored.environments.map((env) => ({
      id: env.id ?? crypto.randomUUID(),
      name: env.name?.trim() || "Environment",
      variables: env.variables ?? {},
    }));
  } else if (stored.variables && Object.keys(stored.variables).length) {
    const id = crypto.randomUUID();
    environments = [{ id, name: "Default", variables: stored.variables }];
    activeEnvironmentId = id;
  }

  if (!environments.some((env) => env.id === activeEnvironmentId)) {
    activeEnvironmentId = environments[0]?.id;
  }

  return {
    defaultBrowser: stored.defaultBrowser ?? defaultSettings.defaultBrowser,
    defaultRunMode: stored.defaultRunMode ?? defaultSettings.defaultRunMode,
    defaultTimeoutMs: stored.defaultTimeoutMs ?? defaultSettings.defaultTimeoutMs,
    defaultFailureBehavior: stored.defaultFailureBehavior ?? defaultSettings.defaultFailureBehavior,
    defaultRetries: stored.defaultRetries ?? defaultSettings.defaultRetries,
    screenshotOnFailure: stored.screenshotOnFailure ?? defaultSettings.screenshotOnFailure,
    environments,
    activeEnvironmentId,
  };
}

export async function writeSettings(input: Partial<AppSettings>): Promise<AppSettings> {
  const next = { ...(await readSettings()), ...input };
  await writeJsonFile(settingsPath, next);
  return next;
}

/* ------------------------------------------------------------------ */
/* Duplication helpers                                                */
/* ------------------------------------------------------------------ */

function cloneSteps(steps: TestCase["steps"]) {
  return steps.map((step) => ({ ...step, id: crypto.randomUUID() }));
}

export async function duplicateTestCase(suiteId: string, caseId: string): Promise<TestCase | null> {
  const suite = await getSuite(suiteId);
  const source = suite?.testCases.find((item) => item.id === caseId);
  if (!source) {
    return null;
  }
  return createTestCase(suiteId, {
    name: `${source.name} (copy)`,
    description: source.description,
    steps: cloneSteps(source.steps),
  });
}

export async function duplicateSuite(suiteId: string): Promise<TestSuite | null> {
  const source = await getSuite(suiteId);
  if (!source) {
    return null;
  }
  const now = new Date().toISOString();
  return createSuite({
    name: `${source.name} (copy)`,
    description: source.description,
    testCases: source.testCases.map((testCase) => ({
      ...testCase,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      lastRun: undefined,
      steps: cloneSteps(testCase.steps),
    })),
  });
}
