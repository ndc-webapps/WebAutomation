import { AutomationFlow, AutomationStep } from "@/lib/types";
import { normalizeNavigationUrl } from "@/lib/url";

function jsString(value = "") {
  return JSON.stringify(value);
}

function locatorExpression(step: AutomationStep) {
  const selector = step.selector ?? "";

  if (step.locatorType === "role") {
    const role = step.role || "button";
    const name = step.name || step.text || selector;
    return name
      ? `page.getByRole(${jsString(role)}, { name: ${jsString(name)} })`
      : `page.getByRole(${jsString(role)})`;
  }

  if (step.locatorType === "text") {
    return `page.getByText(${jsString(step.text || selector)})`;
  }

  if (step.locatorType === "xpath") {
    const xpath = selector.startsWith("xpath=") ? selector : `xpath=${selector}`;
    return `page.locator(${jsString(xpath)})`;
  }

  return `page.locator(${jsString(selector)})`;
}

function stepLine(step: AutomationStep) {
  switch (step.type) {
    case "goto":
      if (!step.url) {
        return "  // TODO: Add a URL for this step.";
      }
      return `  await page.goto(${jsString(normalizeNavigationUrl(step.url))});`;
    case "click":
      return `  await ${locatorExpression(step)}.click();`;
    case "type":
      return `  await ${locatorExpression(step)}.fill(${jsString(step.value)});`;
    case "select":
      if (step.optionLabel) {
        return `  await ${locatorExpression(step)}.selectOption({ label: ${jsString(step.optionLabel)} });`;
      }
      return `  await ${locatorExpression(step)}.selectOption(${jsString(step.optionValue ?? step.value)});`;
    case "hover":
      return `  await ${locatorExpression(step)}.hover();`;
    case "scroll":
      if (step.scrollTo === "element") {
        return `  await ${locatorExpression(step)}.scrollIntoViewIfNeeded();`;
      }
      if (step.scrollTo === "bottom") {
        return `  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));`;
      }
      if (step.scrollTo === "top") {
        return `  await page.evaluate(() => window.scrollTo(0, 0));`;
      }
      return `  await page.mouse.wheel(0, ${step.scrollY ?? 600});`;
    case "upload":
      return `  await ${locatorExpression(step)}.setInputFiles(${jsString(step.filePath)});`;
    case "wait":
      return `  await page.waitForTimeout(${step.ms ?? 1000});`;
    case "keyboard":
      if (step.selector || step.locatorType === "text" || step.locatorType === "role") {
        return `  await ${locatorExpression(step)}.focus();\n  await page.keyboard.press(${jsString(step.key || "Enter")});`;
      }
      return `  await page.keyboard.press(${jsString(step.key || "Enter")});`;
    case "browserWindow":
      return `  // ${step.windowAction || "maximize"} browser window. In Playwright Test, configure this with browser-specific launch/CDP code if needed.`;
    case "closeBrowser":
      return "  await page.close();";
    case "assertText":
      if (step.selector) {
        return `  await expect(${locatorExpression(step)}).toContainText(${jsString(step.text)});`;
      }
      return `  await expect(page.getByText(${jsString(step.text)})).toBeVisible();`;
    case "assertElement":
      return `  await expect(${locatorExpression(step)}).toBeVisible();`;
    case "assertUrl":
      return `  expect(page.url()).toContain(${jsString(step.text)});`;
    case "assertTitle":
      return `  expect(await page.title()).toContain(${jsString(step.text)});`;
    case "assertValue":
      return `  await expect(${locatorExpression(step)}).toHaveValue(${jsString(step.value)});`;
    case "screenshot":
      return `  await page.screenshot({ path: ${jsString(`screenshots/${step.screenshotName || "autopilot-qa.png"}`)}, fullPage: true });`;
    default:
      return "  // TODO: Unsupported step type";
  }
}

export function exportFlowToPlaywright(flow: AutomationFlow) {
  const safeName = flow.name.replace(/'/g, "\\'");
  const lines = flow.steps
    .map((step) => {
      const main = stepLine(step);
      return step.waitBefore && step.waitBefore > 0
        ? `  await page.waitForTimeout(${step.waitBefore});\n${main}`
        : main;
    })
    .join("\n");

  return `import { test, expect } from '@playwright/test';

test('${safeName}', async ({ page }) => {
${lines || "  // Add automation steps in AutoPilot QA first."}
});
`;
}
