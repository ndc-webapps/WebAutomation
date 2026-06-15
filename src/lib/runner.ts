import { promises as fs } from "fs";
import path from "path";
import { Browser, chromium, firefox, Locator, Page, webkit } from "playwright";
import {
  AppSettings,
  AutomationFlow,
  AutomationStep,
  BrowserTarget,
  BrowserWindowAction,
  RunLog,
  RunResult,
  StepResult,
  WebObject,
  defaultSettings,
} from "@/lib/types";
import { normalizeNavigationUrl } from "@/lib/url";
import { generatePdfReport } from "@/lib/pdf-report";

const runsDir = path.join(process.cwd(), "public", "runs");

export type RunOptions = {
  objects?: WebObject[];
  settings?: AppSettings;
  generateReport?: boolean;
};

function log(logs: RunLog[], level: RunLog["level"], message: string) {
  logs.push({ level, message, timestamp: new Date().toISOString() });
}

function describeStep(step: AutomationStep) {
  return step.label || step.type;
}

function normalizeXpath(selector: string) {
  return selector.startsWith("xpath=") ? selector : `xpath=${selector}`;
}

function browserLabel(browser: BrowserTarget = "chromium") {
  const map: Record<BrowserTarget, string> = {
    chrome: "Google Chrome",
    msedge: "Microsoft Edge",
    brave: "Brave",
    firefox: "Firefox",
    webkit: "WebKit / Safari engine",
    chromium: "Chromium",
  };
  return map[browser] ?? "Chromium";
}

async function findBraveExecutable() {
  const candidates = [
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, "BraveSoftware", "Brave-Browser", "Application", "brave.exe")
      : "",
    process.env.PROGRAMFILES
      ? path.join(process.env.PROGRAMFILES, "BraveSoftware", "Brave-Browser", "Application", "brave.exe")
      : "",
    process.env["PROGRAMFILES(X86)"]
      ? path.join(process.env["PROGRAMFILES(X86)"], "BraveSoftware", "Brave-Browser", "Application", "brave.exe")
      : "",
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // try next location
    }
  }
  return undefined;
}

async function launchBrowserForFlow(flow: AutomationFlow, settings: AppSettings, logs: RunLog[]) {
  const openStep = flow.steps.find((step) => step.type === "goto");
  const browser = openStep?.browser ?? settings.defaultBrowser;
  const headless = (openStep?.runMode ?? settings.defaultRunMode) === "headless";

  log(logs, "info", `Opening ${browserLabel(browser)} in ${headless ? "headless" : "visible"} mode.`);

  try {
    if (browser === "firefox") {
      return { browser: await firefox.launch({ headless, slowMo: headless ? 0 : 120 }), headless, browserTarget: browser };
    }
    if (browser === "webkit") {
      return { browser: await webkit.launch({ headless, slowMo: headless ? 0 : 120 }), headless, browserTarget: browser };
    }

    const channel = browser === "chrome" ? "chrome" : browser === "msedge" ? "msedge" : undefined;
    const executablePath = browser === "brave" ? await findBraveExecutable() : undefined;

    if (browser === "brave" && !executablePath) {
      throw new Error("Brave was not found in the standard Windows install locations.");
    }

    return {
      browser: await chromium.launch({ channel, executablePath, headless, slowMo: headless ? 0 : 120 }),
      headless,
      browserTarget: browser,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Browser launch failed.";
    if (browser !== "chromium" && browser !== "firefox" && browser !== "webkit") {
      throw new Error(`${browserLabel(browser)} could not be launched. Choose Chromium or install ${browserLabel(browser)}. ${message}`);
    }
    throw error;
  }
}

/** Fill locator fields from a saved repository object when a step references one. */
function resolveStep(step: AutomationStep, objects: WebObject[]): AutomationStep {
  if (!step.objectId) {
    return step;
  }
  const object = objects.find((item) => item.id === step.objectId);
  if (!object) {
    return step;
  }
  const { type, value } = object.bestLocator;
  if (type === "role") {
    return { ...step, locatorType: "role", role: object.properties.role ?? "button", name: value, selector: value };
  }
  if (type === "text") {
    return { ...step, locatorType: "text", text: value, selector: value };
  }
  return { ...step, locatorType: type, selector: value };
}

function applyVars(value: string | undefined, vars: Record<string, string>): string | undefined {
  if (typeof value !== "string") return value;
  return value.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key: string) => (key in vars ? vars[key] : `{{${key}}}`));
}

/** Resolve {{KEY}} variables in a step using the saved variable list. */
function substituteStep(step: AutomationStep, vars: Record<string, string>): AutomationStep {
  const next = { ...step };
  const fields: Array<keyof AutomationStep> = [
    "url",
    "selector",
    "value",
    "text",
    "name",
    "optionValue",
    "optionLabel",
    "filePath",
    "key",
  ];
  for (const field of fields) {
    const value = next[field];
    if (typeof value === "string") {
      (next as Record<string, unknown>)[field] = applyVars(value, vars);
    }
  }
  return next;
}

function locatorForStep(page: Page, step: AutomationStep): Locator {
  const selector = step.selector ?? "";

  if (step.locatorType === "role") {
    const role = (step.role || "button") as Parameters<Page["getByRole"]>[0];
    const name = step.name || step.text || selector || undefined;
    return name ? page.getByRole(role, { name }) : page.getByRole(role);
  }
  if (step.locatorType === "text") {
    return page.getByText(step.text || selector);
  }
  if (step.locatorType === "xpath") {
    return page.locator(normalizeXpath(selector));
  }
  return page.locator(selector);
}

async function saveScreenshot(page: Page, runId: string, suffix = "failure") {
  const dir = path.join(runsDir, runId, "screenshots");
  await fs.mkdir(dir, { recursive: true });
  const cleanSuffix = suffix.replace(/[^a-z0-9.-]/gi, "-").replace(/\.(png|jpg|jpeg|webp)$/i, "");
  const fileName = `${Date.now()}-${cleanSuffix || "screenshot"}.png`;
  const fullPath = path.join(dir, fileName);
  await page.screenshot({ path: fullPath, fullPage: true });
  return `/runs/${runId}/screenshots/${fileName}`;
}

type RunnerContext = {
  browser?: Browser;
  browserTarget: BrowserTarget;
  browserClosed: boolean;
};

async function setBrowserWindow(page: Page, action: BrowserWindowAction, context: RunnerContext) {
  if (!["chromium", "chrome", "msedge", "brave"].includes(context.browserTarget)) {
    throw new Error("Browser window maximize/minimize is currently supported for Chromium, Chrome, Edge, and Brave.");
  }
  const session = await page.context().newCDPSession(page);
  const { windowId } = await session.send("Browser.getWindowForTarget");
  const windowState = action === "maximize" ? "maximized" : action === "minimize" ? "minimized" : "normal";
  await session.send("Browser.setWindowBounds", { windowId, bounds: { windowState } });
  await session.detach();
}

function requireSelector(step: AutomationStep) {
  if (!step.selector && step.locatorType !== "text" && step.locatorType !== "role") {
    throw new Error(`${step.label || step.type} step is missing a selector or locator target.`);
  }
}

async function executeStep(page: Page, step: AutomationStep, runId: string, context: RunnerContext, timeout: number) {
  switch (step.type) {
    case "goto":
      if (!step.url) {
        throw new Error("Open URL step is missing a URL.");
      }
      await page.goto(normalizeNavigationUrl(step.url), { waitUntil: "domcontentloaded", timeout: 30000 });
      break;
    case "click":
      requireSelector(step);
      await locatorForStep(page, step).first().click({ timeout });
      break;
    case "type":
      requireSelector(step);
      await locatorForStep(page, step).first().fill(step.value ?? "", { timeout });
      break;
    case "select":
      requireSelector(step);
      if (step.optionLabel) {
        await locatorForStep(page, step).first().selectOption({ label: step.optionLabel }, { timeout });
      } else {
        await locatorForStep(page, step).first().selectOption(step.optionValue ?? step.value ?? "", { timeout });
      }
      break;
    case "hover":
      requireSelector(step);
      await locatorForStep(page, step).first().hover({ timeout });
      break;
    case "scroll":
      if (step.scrollTo === "element") {
        requireSelector(step);
        await locatorForStep(page, step).first().scrollIntoViewIfNeeded({ timeout });
      } else if (step.scrollTo === "bottom") {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      } else if (step.scrollTo === "top") {
        await page.evaluate(() => window.scrollTo(0, 0));
      } else {
        await page.mouse.wheel(0, step.scrollY ?? 600);
      }
      break;
    case "upload":
      requireSelector(step);
      if (!step.filePath) {
        throw new Error("Upload file step is missing a file path.");
      }
      await locatorForStep(page, step).first().setInputFiles(step.filePath, { timeout });
      break;
    case "wait":
      await page.waitForTimeout(step.ms ?? 1000);
      break;
    case "keyboard":
      if (!step.key) {
        throw new Error("Keyboard action step is missing a key.");
      }
      if (step.selector || step.locatorType === "text" || step.locatorType === "role") {
        await locatorForStep(page, step).first().focus({ timeout });
      }
      await page.keyboard.press(step.key);
      break;
    case "browserWindow":
      await setBrowserWindow(page, step.windowAction ?? "maximize", context);
      break;
    case "closeBrowser":
      if (context.browserClosed) break;
      await context.browser?.close();
      context.browserClosed = true;
      break;
    case "assertText":
      if (!step.text) {
        throw new Error("Assert text step is missing expected text.");
      }
      if (step.selector) {
        await locatorForStep(page, step).first().waitFor({ state: "visible", timeout });
        const content = await locatorForStep(page, step).first().innerText({ timeout });
        if (!content.includes(step.text)) {
          throw new Error(`Text "${step.text}" was not found in "${step.selector}".`);
        }
      } else {
        await page.getByText(step.text).first().waitFor({ state: "visible", timeout });
      }
      break;
    case "assertElement":
      requireSelector(step);
      await locatorForStep(page, step).first().waitFor({ state: "visible", timeout });
      break;
    case "assertUrl": {
      const current = page.url();
      if (!current.includes(step.text ?? "")) {
        throw new Error(`URL "${current}" does not contain "${step.text ?? ""}".`);
      }
      break;
    }
    case "assertTitle": {
      const title = await page.title();
      if (!title.includes(step.text ?? "")) {
        throw new Error(`Page title "${title}" does not contain "${step.text ?? ""}".`);
      }
      break;
    }
    case "assertValue": {
      requireSelector(step);
      const value = await locatorForStep(page, step).first().inputValue({ timeout });
      if (value !== (step.value ?? "")) {
        throw new Error(`Value "${value}" does not equal expected "${step.value ?? ""}".`);
      }
      break;
    }
    case "screenshot":
      return saveScreenshot(page, runId, step.screenshotName || "step");
    default:
      throw new Error(`Unsupported step type: ${step.type}`);
  }
  return undefined;
}

export async function runFlow(flow: AutomationFlow, options: RunOptions = {}): Promise<RunResult> {
  const settings = options.settings ?? defaultSettings;
  const objects = options.objects ?? [];
  const runId = crypto.randomUUID();
  const startedAt = new Date();
  const logs: RunLog[] = [];
  const stepResults: StepResult[] = [];
  let screenshotPath: string | undefined;
  let failedStepIndex: number | undefined;
  let page: Page | undefined;
  let hardFailure: string | undefined;
  const runnerContext: RunnerContext = { browserTarget: settings.defaultBrowser, browserClosed: false };
  const environment = settings.environments?.find((env) => env.id === settings.activeEnvironmentId);
  const vars: Record<string, string> = environment?.variables ?? {};

  const finalize = async (status: RunResult["status"], error?: string): Promise<RunResult> => {
    if (!runnerContext.browserClosed) {
      log(logs, "info", "Browser left open. Add a Close browser step to close it automatically.");
    }
    const endedAt = new Date();
    const result: RunResult = {
      status,
      runId,
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      durationMs: endedAt.getTime() - startedAt.getTime(),
      error,
      failedStepIndex,
      screenshotPath,
      logs,
      stepResults,
      browser: runnerContext.browserTarget,
      environment: environment?.name,
    };
    if (options.generateReport) {
      try {
        result.reportPath = await generatePdfReport(runId, flow.name, result);
        log(logs, "info", `PDF report saved: ${result.reportPath}`);
      } catch (reportError) {
        log(logs, "error", `Could not build PDF report: ${reportError instanceof Error ? reportError.message : "unknown"}`);
      }
    }
    return result;
  };

  log(logs, "info", `Started "${flow.name}" with ${flow.steps.length} step(s).`);

  try {
    const launched = await launchBrowserForFlow(flow, settings, logs);
    runnerContext.browser = launched.browser;
    runnerContext.browserTarget = launched.browserTarget;
    page = await runnerContext.browser.newPage({ viewport: { width: 1440, height: 1000 } });

    for (let index = 0; index < flow.steps.length; index += 1) {
      const step = substituteStep(resolveStep(flow.steps[index], objects), vars);
      const behavior = step.failureBehavior ?? settings.defaultFailureBehavior;
      const timeout = step.timeoutMs ?? settings.defaultTimeoutMs;
      const maxAttempts = Math.max(1, (step.retries ?? settings.defaultRetries ?? 0) + 1);
      const stepStart = Date.now();
      log(logs, "info", `Step ${index + 1}: ${describeStep(step)}`);

      try {
        if (step.waitBefore && step.waitBefore > 0 && !runnerContext.browserClosed) {
          log(logs, "info", `Waiting ${step.waitBefore} ms before step ${index + 1}.`);
          await page.waitForTimeout(step.waitBefore);
        }
        let stepScreenshotPath: string | undefined;
        for (let attempt = 1; ; attempt += 1) {
          try {
            stepScreenshotPath = await executeStep(page, step, runId, runnerContext, timeout);
            break;
          } catch (attemptError) {
            if (attempt >= maxAttempts) {
              throw attemptError;
            }
            log(logs, "info", `Step ${index + 1} failed, retrying (${attempt}/${maxAttempts - 1})...`);
          }
        }
        if (stepScreenshotPath) {
          screenshotPath = stepScreenshotPath;
          log(logs, "info", `Saved screenshot: ${stepScreenshotPath}`);
        }
        log(logs, "success", `Step ${index + 1} passed.`);
        stepResults.push({
          index,
          label: describeStep(step),
          type: step.type,
          status: "passed",
          durationMs: Date.now() - stepStart,
          screenshotPath: stepScreenshotPath,
        });
      } catch (stepError) {
        const message = stepError instanceof Error ? stepError.message : "Step failed.";
        log(logs, "error", `Step ${index + 1} failed: ${message}`);
        let stepShot: string | undefined;
        if (settings.screenshotOnFailure && page && !runnerContext.browserClosed) {
          try {
            stepShot = await saveScreenshot(page, runId, `step-${index + 1}-failure`);
            screenshotPath = stepShot;
          } catch {
            // ignore screenshot failure
          }
        }
        stepResults.push({
          index,
          label: describeStep(step),
          type: step.type,
          status: "failed",
          durationMs: Date.now() - stepStart,
          error: message,
          screenshotPath: stepShot,
        });
        if (failedStepIndex === undefined) {
          failedStepIndex = index + 1;
          hardFailure = message;
        }
        if (behavior === "stop") {
          for (let rest = index + 1; rest < flow.steps.length; rest += 1) {
            const restStep = flow.steps[rest];
            stepResults.push({
              index: rest,
              label: restStep.label || restStep.type,
              type: restStep.type,
              status: "skipped",
              durationMs: 0,
            });
          }
          break;
        }
      }
    }

    const failed = stepResults.some((result) => result.status === "failed");
    log(logs, failed ? "error" : "success", failed ? "Automation finished with failures." : "Automation passed.");
    return finalize(failed ? "failed" : "passed", hardFailure);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown runner error.";
    log(logs, "error", message);
    if (page && !runnerContext.browserClosed) {
      try {
        screenshotPath = await saveScreenshot(page, runId, "failure");
        log(logs, "info", `Saved failure screenshot: ${screenshotPath}`);
      } catch {
        // ignore
      }
    }
    return finalize("failed", message);
  }
}
