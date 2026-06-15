import { chromium } from "playwright";
import { ScannedElement, ScannerResult } from "@/lib/types";
import { installInspector } from "@/lib/browser-inspect";

declare global {
  interface Window {
    __apInspect: (element: Element) => ScannedElement;
    __apScanAll: () => ScannedElement[];
    __autopilotPickElement: (element: ScannedElement) => void;
    __autopilotCancelPick: (message: string) => void;
  }
}

export async function scanUrl(url: string): Promise<ScannerResult> {
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    await page.addInitScript(installInspector);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(800);

    const title = await page.title();
    const elements = await page.evaluate(() => window.__apScanAll());

    return { url: page.url(), title, elements };
  } finally {
    await browser.close();
  }
}

export async function pickElement(
  url: string,
  timeoutMs = 120000,
): Promise<ScannerResult & { element: ScannedElement }> {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, bypassCSP: true });
  const page = await context.newPage();
  await page.addInitScript(installInspector);
  let settled = false;

  try {
    let finishPick: (element: ScannedElement) => void = () => undefined;
    let failPick: (message: string) => void = () => undefined;
    const pickedElementPromise = new Promise<ScannedElement>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout>;
      const finish = (element: ScannedElement) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(element);
      };
      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error(message));
      };
      timer = setTimeout(() => fail("Element picker timed out before an element was clicked."), timeoutMs);
      page.once("close", () => fail("Picker window was closed before an element was clicked."));
      finishPick = finish;
      failPick = fail;
    });

    await page.exposeFunction("__autopilotPickElement", (element: ScannedElement) => finishPick(element));
    await page.exposeFunction("__autopilotCancelPick", (message: string) => failPick(message));
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

    await page.evaluate(() => {
      const marker = "autopilot-picker-ui";
      document.getElementById(marker)?.remove();
      const container = document.createElement("div");
      container.id = marker;
      container.innerHTML = `
        <div data-autopilot-banner>AutoPilot QA picker is active. Click one element to capture it. Press Esc to cancel.</div>
        <div data-autopilot-highlight></div>
      `;
      document.documentElement.appendChild(container);

      const style = document.createElement("style");
      style.textContent = `
        html, body, * { cursor: crosshair !important; }
        #${marker} { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; font-family: Inter, system-ui, sans-serif; }
        #${marker} [data-autopilot-banner] {
          position: fixed; left: 50%; top: 16px; transform: translateX(-50%);
          background: #101719; color: #fff; border: 2px solid #26b39e; border-radius: 8px;
          padding: 12px 16px; box-shadow: 0 18px 40px rgba(0,0,0,.24); font-size: 14px; font-weight: 800;
        }
        #${marker} [data-autopilot-highlight] {
          position: fixed; display: none; border: 3px solid #26b39e; background: rgba(38, 179, 158, .16);
          border-radius: 6px; box-shadow: 0 0 0 9999px rgba(16, 23, 25, .10);
        }
      `;
      document.head.appendChild(style);

      const highlight = container.querySelector("[data-autopilot-highlight]") as HTMLDivElement;
      const isPickerUi = (target: EventTarget | null) =>
        target instanceof Element && Boolean(target.closest(`#${marker}`));
      const cleanup = () => {
        document.removeEventListener("mousemove", onMove, true);
        document.removeEventListener("click", onClick, true);
        document.removeEventListener("keydown", onKeyDown, true);
        style.remove();
        container.remove();
      };
      const onMove = (event: MouseEvent) => {
        if (!(event.target instanceof Element) || isPickerUi(event.target)) return;
        const rect = event.target.getBoundingClientRect();
        highlight.style.display = "block";
        highlight.style.left = `${Math.max(rect.left, 0)}px`;
        highlight.style.top = `${Math.max(rect.top, 0)}px`;
        highlight.style.width = `${Math.max(rect.width, 0)}px`;
        highlight.style.height = `${Math.max(rect.height, 0)}px`;
      };
      const onClick = (event: MouseEvent) => {
        if (!(event.target instanceof Element) || isPickerUi(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        const element = window.__apInspect(event.target);
        cleanup();
        window.__autopilotPickElement(element);
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          cleanup();
          window.__autopilotCancelPick("Element picker was cancelled.");
        }
      };

      document.addEventListener("mousemove", onMove, true);
      document.addEventListener("click", onClick, true);
      document.addEventListener("keydown", onKeyDown, true);
    });

    const pickedElement = await pickedElementPromise;
    const title = await page.title().catch(() => "");
    const currentUrl = page.url();
    await browser.close();
    return { url: currentUrl, title, elements: [pickedElement], element: pickedElement };
  } catch (error) {
    await browser.close();
    throw error;
  }
}
