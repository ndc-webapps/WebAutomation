export type FlowStatus = "idle" | "running" | "passed" | "failed" | "skipped";

export type StepType =
  | "goto"
  | "click"
  | "type"
  | "select"
  | "hover"
  | "scroll"
  | "upload"
  | "wait"
  | "keyboard"
  | "browserWindow"
  | "closeBrowser"
  | "assertText"
  | "assertElement"
  | "assertUrl"
  | "assertTitle"
  | "assertValue";

// Note: "screenshot" kept as a valid runtime step for backward compatibility.
export type AnyStepType = StepType | "screenshot";

export type LocatorType = "css" | "xpath" | "text" | "role";
export type BrowserTarget = "chromium" | "chrome" | "msedge" | "brave" | "firefox" | "webkit";
export type BrowserRunMode = "visible" | "headless";
export type BrowserWindowAction = "maximize" | "minimize" | "normal";
export type FailureBehavior = "stop" | "continue";
export type ScrollTarget = "top" | "bottom" | "element";

export type AutomationStep = {
  id: string;
  type: AnyStepType;
  label?: string;
  browser?: BrowserTarget;
  runMode?: BrowserRunMode;
  windowAction?: BrowserWindowAction;
  url?: string;
  selector?: string;
  locatorType?: LocatorType;
  role?: string;
  name?: string;
  value?: string;
  key?: string;
  text?: string;
  ms?: number;
  screenshotName?: string;
  // Repository link: when set, locator is resolved from the saved web object.
  objectId?: string;
  // select
  optionValue?: string;
  optionLabel?: string;
  // scroll
  scrollTo?: ScrollTarget;
  scrollY?: number;
  // upload
  filePath?: string;
  // execution config
  waitBefore?: number;
  failureBehavior?: FailureBehavior;
  timeoutMs?: number;
  retries?: number;
};

export type RunLog = {
  level: "info" | "success" | "error";
  message: string;
  timestamp: string;
};

export type StepResult = {
  index: number;
  label: string;
  type: AnyStepType;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  error?: string;
  screenshotPath?: string;
};

export type RunResult = {
  status: Exclude<FlowStatus, "idle" | "running">;
  runId?: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  error?: string;
  failedStepIndex?: number;
  screenshotPath?: string;
  reportPath?: string;
  logs: RunLog[];
  stepResults?: StepResult[];
  browser?: BrowserTarget;
  environment?: string;
};

export type TestCase = {
  id: string;
  suiteId?: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  steps: AutomationStep[];
  lastRun?: RunResult;
};

export type TestSuite = {
  id: string;
  name: string;
  description?: string;
  locked?: boolean;
  createdAt: string;
  updatedAt: string;
  testCases: TestCase[];
};

export type AutomationFlow = TestCase;

export type ElementCategory =
  | "button"
  | "textbox"
  | "dropdown"
  | "link"
  | "image"
  | "logo"
  | "text"
  | "checkbox"
  | "radio"
  | "table"
  | "form"
  | "modal"
  | "menu"
  | "other";

export type LocatorStrategy =
  | "data-testid"
  | "id"
  | "name"
  | "aria-label"
  | "placeholder"
  | "role"
  | "text"
  | "css"
  | "relative-xpath"
  | "xpath";

export type LocatorCandidate = {
  type: LocatorType;
  strategy: LocatorStrategy;
  value: string;
  playwright: string;
  confidence: number;
};

export type ScannedElement = {
  tagName: string;
  category: ElementCategory;
  id?: string;
  name?: string;
  className?: string;
  text?: string;
  ariaLabel?: string;
  placeholder?: string;
  role?: string;
  type?: string;
  title?: string;
  href?: string;
  src?: string;
  dataAttributes?: Record<string, string>;
  cssSelector: string;
  xpath: string;
  relativeXpath: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  visible: boolean;
  enabled: boolean;
  recommendedLocator: string;
  locatorType: LocatorType;
  selector: string;
  confidence: "high" | "medium" | "low";
  confidenceScore: number;
  bestStrategy: LocatorStrategy;
  candidates: LocatorCandidate[];
};

export type ScannerResult = {
  url: string;
  title: string;
  elements: ScannedElement[];
};

export type WebObject = {
  id: string;
  name: string;
  page: string;
  url?: string;
  category: ElementCategory;
  tagName: string;
  bestLocator: { type: LocatorType; value: string; strategy: LocatorStrategy };
  alternates: LocatorCandidate[];
  properties: Partial<ScannedElement>;
  screenshot?: string;
  createdAt: string;
  lastScannedAt: string;
  usedByCaseIds?: string[];
};

export type RunRecord = RunResult & {
  id: string;
  caseId: string;
  caseName: string;
  suiteId: string;
  suiteName: string;
  totalSteps: number;
  passedSteps: number;
  failedSteps: number;
  skippedSteps: number;
};

/** A Postman-style environment group holding {{KEY}} variables. */
export type Environment = {
  id: string;
  name: string;
  variables: Record<string, string>;
};

export type AppSettings = {
  defaultBrowser: BrowserTarget;
  defaultRunMode: BrowserRunMode;
  defaultTimeoutMs: number;
  defaultFailureBehavior: FailureBehavior;
  defaultRetries: number;
  screenshotOnFailure: boolean;
  environments: Environment[];
  activeEnvironmentId?: string;
};

export const defaultSettings: AppSettings = {
  defaultBrowser: "chromium",
  defaultRunMode: "visible",
  defaultTimeoutMs: 10000,
  defaultFailureBehavior: "stop",
  defaultRetries: 0,
  screenshotOnFailure: true,
  environments: [],
  activeEnvironmentId: undefined,
};
