import { chromium } from "playwright";
import { AutomationStep, ScannedElement } from "@/lib/types";
import { installInspector } from "@/lib/browser-inspect";
import { normalizeNavigationUrl } from "@/lib/url";

type RecordedEvent = {
  action: "click" | "type" | "select";
  element: ScannedElement;
  value?: string;
};

function elementLocatorPatch(element: ScannedElement): Partial<AutomationStep> {
  if (element.locatorType === "role") {
    return { locatorType: "role", role: element.role ?? "button", name: element.selector, selector: element.selector };
  }
  if (element.locatorType === "text") {
    return { locatorType: "text", text: element.selector, selector: element.selector };
  }
  return { locatorType: element.locatorType, selector: element.selector };
}

function shortName(element: ScannedElement) {
  return element.text || element.ariaLabel || element.placeholder || element.name || element.id || element.tagName;
}

/**
 * Opens a visible browser at `url`, records the user's interactions, and
 * returns them as automation steps once the user closes the window.
 */
export async function recordSession(url: string, maxMs = 600000): Promise<AutomationStep[]> {
  const target = normalizeNavigationUrl(url);
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, bypassCSP: true });
  const page = await context.newPage();
  const steps: AutomationStep[] = [];
  let lastUrl = "";

  const pushGoto = (navUrl: string) => {
    if (!navUrl || navUrl === "about:blank" || navUrl === lastUrl) {
      return;
    }
    lastUrl = navUrl;
    steps.push({
      id: crypto.randomUUID(),
      type: "goto",
      label: steps.length === 0 ? "Open URL" : "Navigate to URL",
      url: navUrl,
      browser: "chromium",
      runMode: "visible",
    });
  };

  await page.addInitScript(installInspector);
  await page.exposeFunction("__apRecord", (event: RecordedEvent) => {
    if (event.action === "click") {
      steps.push({
        id: crypto.randomUUID(),
        type: "click",
        label: `Click ${shortName(event.element)}`,
        ...elementLocatorPatch(event.element),
      });
    } else if (event.action === "type") {
      steps.push({
        id: crypto.randomUUID(),
        type: "type",
        label: `Type into ${shortName(event.element)}`,
        value: event.value ?? "",
        ...elementLocatorPatch(event.element),
      });
    } else if (event.action === "select") {
      steps.push({
        id: crypto.randomUUID(),
        type: "select",
        label: `Select in ${shortName(event.element)}`,
        optionValue: event.value ?? "",
        ...elementLocatorPatch(event.element),
      });
    }
  });

  await page.addInitScript(() => {
    const record = (window as unknown as { __apRecord: (event: RecordedEvent) => void }).__apRecord;
    const inspect = (window as unknown as { __apInspect: (el: Element) => ScannedElement }).__apInspect;
    if (!record || !inspect) {
      return;
    }
    document.addEventListener(
      "click",
      (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const actionable = target.closest("button, a[href], [role='button'], input[type='submit'], input[type='button'], summary");
        const el = actionable ?? target;
        const tag = el.tagName.toLowerCase();
        if (tag === "select" || ((el as HTMLInputElement).type || "") === "text") return;
        record({ action: "click", element: inspect(el) });
      },
      true,
    );
    document.addEventListener(
      "change",
      (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const tag = target.tagName.toLowerCase();
        if (tag === "select") {
          record({ action: "select", element: inspect(target), value: (target as HTMLSelectElement).value });
        } else if (tag === "input" || tag === "textarea") {
          const type = (target as HTMLInputElement).type;
          if (["checkbox", "radio", "button", "submit", "file"].includes(type)) {
            record({ action: "click", element: inspect(target) });
          } else {
            record({ action: "type", element: inspect(target), value: (target as HTMLInputElement).value });
          }
        }
      },
      true,
    );
  });

  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) {
      pushGoto(frame.url());
    }
  });

  await page.goto(target, { waitUntil: "domcontentloaded", timeout: 30000 });

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => resolve(), maxMs);
    page.once("close", () => {
      clearTimeout(timer);
      resolve();
    });
    browser.on("disconnected", () => {
      clearTimeout(timer);
      resolve();
    });
  });

  await browser.close().catch(() => undefined);

  // Ensure there is always an opening navigation step.
  if (steps.length && steps[0].type !== "goto") {
    steps.unshift({
      id: crypto.randomUUID(),
      type: "goto",
      label: "Open URL",
      url: target,
      browser: "chromium",
      runMode: "visible",
    });
  }
  return steps;
}
