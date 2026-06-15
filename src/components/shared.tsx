"use client";

import {
  Activity,
  ArrowDownToLine,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  CircleDot,
  FileJson,
  Globe,
  Hand,
  Heading,
  Image as ImageIcon,
  Keyboard,
  Link2,
  ListChecks,
  Maximize2,
  Menu as MenuIcon,
  MousePointerClick,
  MoveVertical,
  Power,
  Search,
  Square,
  Table as TableIcon,
  TextCursorInput,
  Timer,
  Type,
  Upload,
} from "lucide-react";
import {
  AnyStepType,
  AppSettings,
  AutomationStep,
  BrowserRunMode,
  BrowserTarget,
  BrowserWindowAction,
  ElementCategory,
  FailureBehavior,
  FlowStatus,
  LocatorType,
  ScannedElement,
  ScrollTarget,
  StepType,
  TestCase,
} from "@/lib/types";

export const stepTemplates: Array<{ type: StepType; label: string; hint: string; icon: typeof Activity }> = [
  { type: "goto", label: "Open / Navigate", hint: "Open a browser at a URL", icon: ArrowDownToLine },
  { type: "click", label: "Click object", hint: "Press a button or link", icon: MousePointerClick },
  { type: "type", label: "Type text", hint: "Fill an input", icon: Type },
  { type: "select", label: "Select dropdown", hint: "Choose an option", icon: ChevronDown },
  { type: "hover", label: "Hover", hint: "Move over an element", icon: Hand },
  { type: "scroll", label: "Scroll", hint: "Scroll the page or to an element", icon: MoveVertical },
  { type: "upload", label: "Upload file", hint: "Set a file input", icon: Upload },
  { type: "keyboard", label: "Press key", hint: "Enter, Tab, Escape...", icon: Keyboard },
  { type: "assertText", label: "Verify text", hint: "Check visible copy", icon: CheckCircle2 },
  { type: "assertElement", label: "Verify element exists", hint: "Check a locator", icon: Search },
  { type: "assertUrl", label: "Verify URL", hint: "Check the page URL", icon: Globe },
  { type: "assertTitle", label: "Verify title", hint: "Check the page title", icon: Heading },
  { type: "assertValue", label: "Verify input value", hint: "Check a field value", icon: TextCursorInput },
  { type: "browserWindow", label: "Browser window", hint: "Maximize or minimize", icon: Maximize2 },
  { type: "closeBrowser", label: "Close browser", hint: "End the browser session", icon: Power },
];

export function stepIcon(type: AnyStepType) {
  if (type === "screenshot") return FileJson;
  if (type === "wait") return Timer;
  return stepTemplates.find((item) => item.type === type)?.icon ?? Activity;
}

export const locatorTypes: LocatorType[] = ["css", "xpath", "text", "role"];

export const browserOptions: Array<{ value: BrowserTarget; label: string }> = [
  { value: "chromium", label: "Chromium" },
  { value: "chrome", label: "Google Chrome" },
  { value: "msedge", label: "Microsoft Edge" },
  { value: "brave", label: "Brave" },
  { value: "firefox", label: "Firefox" },
  { value: "webkit", label: "Safari / WebKit" },
];

export const runModeOptions: Array<{ value: BrowserRunMode; label: string }> = [
  { value: "visible", label: "Visible browser" },
  { value: "headless", label: "Headless" },
];

export const failureBehaviors: Array<{ value: FailureBehavior; label: string }> = [
  { value: "stop", label: "Stop test on failure" },
  { value: "continue", label: "Continue on failure" },
];

export const scrollTargets: Array<{ value: ScrollTarget; label: string }> = [
  { value: "bottom", label: "To bottom" },
  { value: "top", label: "To top" },
  { value: "element", label: "To element" },
];

export const keyboardKeyOptions = [
  "Enter",
  "Tab",
  "Escape",
  "Space",
  "Backspace",
  "Delete",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Custom",
];

export const browserWindowActions: Array<{ value: BrowserWindowAction; label: string }> = [
  { value: "maximize", label: "Maximize" },
  { value: "minimize", label: "Minimize" },
  { value: "normal", label: "Normal window" },
];

export function newStep(type: StepType): AutomationStep {
  const id = crypto.randomUUID();
  switch (type) {
    case "goto":
      return { id, type, label: "Open URL", url: "https://example.com", browser: "chromium", runMode: "visible" };
    case "click":
      return { id, type, label: "Click object", locatorType: "css", selector: "#login-button" };
    case "type":
      return { id, type, label: "Type text", locatorType: "css", selector: "#username", value: "testuser" };
    case "select":
      return { id, type, label: "Select option", locatorType: "css", selector: "#country", optionValue: "" };
    case "hover":
      return { id, type, label: "Hover element", locatorType: "css", selector: "#menu" };
    case "scroll":
      return { id, type, label: "Scroll page", scrollTo: "bottom" };
    case "upload":
      return { id, type, label: "Upload file", locatorType: "css", selector: "input[type=file]", filePath: "" };
    case "wait":
      return { id, type, label: "Wait", ms: 1000 };
    case "keyboard":
      return { id, type, label: "Press Enter", key: "Enter" };
    case "browserWindow":
      return { id, type, label: "Maximize browser", windowAction: "maximize" };
    case "assertText":
      return { id, type, label: "Verify text", text: "Dashboard" };
    case "assertElement":
      return { id, type, label: "Verify element exists", locatorType: "css", selector: "#dashboard" };
    case "assertUrl":
      return { id, type, label: "Verify URL", text: "/dashboard" };
    case "assertTitle":
      return { id, type, label: "Verify title", text: "Dashboard" };
    case "assertValue":
      return { id, type, label: "Verify input value", locatorType: "css", selector: "#username", value: "testuser" };
    case "closeBrowser":
      return { id, type, label: "Close browser" };
  }
}

export function smartStepForCategory(category: ElementCategory): StepType {
  switch (category) {
    case "button":
    case "link":
    case "checkbox":
    case "radio":
    case "menu":
      return "click";
    case "textbox":
      return "type";
    case "dropdown":
      return "select";
    case "image":
    case "logo":
      return "assertElement";
    case "text":
      return "assertText";
    default:
      return "click";
  }
}

export function elementLocatorPatch(element: ScannedElement, locatorType: LocatorType): Partial<AutomationStep> {
  const display =
    element.text || element.ariaLabel || element.placeholder || element.name || element.id || element.cssSelector;
  if (locatorType === "xpath") {
    return { locatorType: "xpath", selector: element.relativeXpath || element.xpath };
  }
  if (locatorType === "text") {
    return { locatorType: "text", selector: display, text: display };
  }
  if (locatorType === "role" && element.role) {
    return { locatorType: "role", role: element.role, name: display, selector: display };
  }
  return { locatorType: "css", selector: element.selector || element.cssSelector };
}

const categoryIcons: Record<ElementCategory, typeof Activity> = {
  button: MousePointerClick,
  textbox: Type,
  dropdown: ChevronDown,
  link: Link2,
  image: ImageIcon,
  logo: ImageIcon,
  text: Type,
  checkbox: CheckSquare,
  radio: CircleDot,
  table: TableIcon,
  form: Square,
  modal: Square,
  menu: MenuIcon,
  other: Square,
};

export function categoryIcon(category: ElementCategory) {
  return categoryIcons[category] ?? Square;
}

export function statusFor(testCase: TestCase): FlowStatus {
  return testCase.lastRun?.status ?? "idle";
}

export function formatDate(value?: string) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function formatDuration(ms?: number) {
  if (!ms && ms !== 0) return "-";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

export function StatusBadge({ status }: { status: FlowStatus }) {
  const Icon = status === "passed" ? CheckCircle2 : status === "failed" ? Square : Activity;
  return (
    <span className={`status status-${status}`}>
      <Icon size={14} />
      {status === "idle" ? "Not run" : status}
    </span>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string | number | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={type} value={value ?? ""} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

/** Replace {{KEY}} tokens in a string using the supplied variables. */
export function applyVariables(value: string, vars: Record<string, string>): string {
  return value.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key: string) => (key in vars ? vars[key] : `{{${key}}}`));
}

/** Variables of the active environment from settings. */
export function activeVariables(settings: AppSettings): Record<string, string> {
  return settings.environments.find((env) => env.id === settings.activeEnvironmentId)?.variables ?? {};
}

export function downloadJson(name: string, data: unknown) {
  const safe = (name || "export").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safe || "export"}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadCsv(name: string, rows: Array<Array<string | number | undefined>>) {
  const safe = (name || "export").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
  const escape = (value: string | number | undefined) => {
    const str = String(value ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = rows.map((row) => row.map(escape).join(",")).join("\r\n");
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safe || "export"}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Returns blocking configuration problems for a step (empty = good to run). */
export function stepIssues(step: AutomationStep): string[] {
  const issues: string[] = [];
  const hasLocator =
    Boolean(step.objectId) ||
    Boolean(step.selector) ||
    (step.locatorType === "text" && Boolean(step.text)) ||
    (step.locatorType === "role" && Boolean(step.role || step.name));

  switch (step.type) {
    case "goto":
      if (!step.url?.trim()) issues.push("Missing URL");
      break;
    case "click":
    case "hover":
    case "assertElement":
      if (!hasLocator) issues.push("Missing locator");
      break;
    case "type":
      if (!hasLocator) issues.push("Missing locator");
      if (!step.value) issues.push("No text to type");
      break;
    case "select":
      if (!hasLocator) issues.push("Missing locator");
      if (!step.optionValue && !step.optionLabel) issues.push("No option set");
      break;
    case "upload":
      if (!hasLocator) issues.push("Missing locator");
      if (!step.filePath?.trim()) issues.push("Missing file path");
      break;
    case "assertText":
    case "assertUrl":
    case "assertTitle":
      if (!step.text?.trim()) issues.push("Missing expected text");
      break;
    case "assertValue":
      if (!hasLocator) issues.push("Missing locator");
      break;
    case "keyboard":
      if (!step.key?.trim()) issues.push("Missing key");
      break;
    case "wait":
      if (!step.ms || step.ms <= 0) issues.push("No duration");
      break;
  }
  return issues;
}

export function stepSummary(step: AutomationStep) {
  switch (step.type) {
    case "goto":
      return `${step.browser || "chromium"} / ${step.runMode || "visible"}: ${step.url || "No URL set"}`;
    case "click":
      return `${step.locatorType || "css"}: ${step.selector || step.name || step.text || "No target"}`;
    case "type":
      return `${step.selector || step.name || step.text || "No target"} -> ${step.value ? `"${step.value}"` : "No text"}`;
    case "select":
      return `${step.selector || "No target"} -> ${step.optionLabel || step.optionValue || "No option"}`;
    case "hover":
      return `${step.locatorType || "css"}: ${step.selector || "No target"}`;
    case "scroll":
      return step.scrollTo === "element" ? `to ${step.selector || "element"}` : `${step.scrollTo || "wheel"} ${step.scrollY ?? ""}`;
    case "upload":
      return `${step.selector || "file input"} <- ${step.filePath || "No file"}`;
    case "wait":
      return `${step.ms ?? 1000} ms`;
    case "keyboard":
      return step.selector ? `Press ${step.key || "Enter"} on ${step.selector}` : `Press ${step.key || "Enter"}`;
    case "browserWindow":
      return `${step.windowAction || "maximize"} browser`;
    case "assertText":
      return step.selector ? `${step.selector} contains "${step.text || ""}"` : `"${step.text || ""}" is visible`;
    case "assertElement":
      return `${step.locatorType || "css"}: ${step.selector || step.name || step.text || "No target"}`;
    case "assertUrl":
      return `URL contains "${step.text || ""}"`;
    case "assertTitle":
      return `Title contains "${step.text || ""}"`;
    case "assertValue":
      return `${step.selector || "field"} = "${step.value || ""}"`;
    case "screenshot":
      return step.screenshotName || "screenshot.png";
    case "closeBrowser":
      return "Close the active browser";
    default:
      return step.type;
  }
}
