import { promises as fs } from "fs";
import path from "path";
import { chromium } from "playwright";
import { RunResult } from "@/lib/types";

const publicDir = path.join(process.cwd(), "public");

function escapeHtml(value = "") {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDuration(ms?: number) {
  if (ms === undefined) return "-";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

async function embedImage(screenshotPath?: string) {
  if (!screenshotPath) return undefined;
  try {
    const filePath = path.join(publicDir, screenshotPath.replace(/^\//, ""));
    const data = await fs.readFile(filePath);
    return `data:image/png;base64,${data.toString("base64")}`;
  } catch {
    return undefined;
  }
}

function donut(passed: number, failed: number, skipped: number) {
  const total = Math.max(passed + failed + skipped, 1);
  const r = 70;
  const c = 2 * Math.PI * r;
  const segments = [
    { value: passed, color: "#178457" },
    { value: failed, color: "#b23b3b" },
    { value: skipped, color: "#b9ab7d" },
  ];
  let offset = 0;
  const arcs = segments
    .filter((seg) => seg.value > 0)
    .map((seg) => {
      const len = (seg.value / total) * c;
      const arc = `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${seg.color}" stroke-width="26"
        stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)" />`;
      offset += len;
      return arc;
    })
    .join("");
  const passRate = Math.round((passed / total) * 100);
  return `
    <svg width="180" height="180" viewBox="0 0 180 180">
      <circle cx="90" cy="90" r="${r}" fill="none" stroke="#e7ece9" stroke-width="26" />
      ${arcs}
      <text x="90" y="84" text-anchor="middle" font-size="34" font-weight="800" fill="#172024">${passRate}%</text>
      <text x="90" y="108" text-anchor="middle" font-size="13" fill="#66737a">pass rate</text>
    </svg>`;
}

function buildHtml(flowName: string, result: RunResult, images: Array<string | undefined>) {
  const steps = result.stepResults ?? [];
  const passed = steps.filter((s) => s.status === "passed").length;
  const failed = steps.filter((s) => s.status === "failed").length;
  const skipped = steps.filter((s) => s.status === "skipped").length;
  const overall = result.status.toUpperCase();
  const overallColor = result.status === "passed" ? "#178457" : "#b23b3b";

  const stepRows = steps
    .map((step, i) => {
      const color = step.status === "passed" ? "#178457" : step.status === "failed" ? "#b23b3b" : "#8a7e57";
      const bg = step.status === "passed" ? "#e4f7ec" : step.status === "failed" ? "#fdeaea" : "#f1efe6";
      const img = images[i]
        ? `<div class="shot"><img src="${images[i]}" alt="step ${i + 1} screenshot" /></div>`
        : "";
      const err = step.error ? `<div class="err">${escapeHtml(step.error)}</div>` : "";
      return `
        <div class="step">
          <div class="step-head">
            <span class="num">${i + 1}</span>
            <div class="step-copy">
              <strong>${escapeHtml(step.label || step.type)}</strong>
              <small>${escapeHtml(step.type)} &middot; ${formatDuration(step.durationMs)}</small>
            </div>
            <span class="pill" style="color:${color};background:${bg}">${step.status}</span>
          </div>
          ${err}
          ${img}
        </div>`;
    })
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"/>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #172024; margin: 0; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #177f72; padding-bottom: 16px; }
    .header h1 { margin: 0 0 4px; font-size: 24px; }
    .muted { color: #66737a; font-size: 13px; }
    .overall { font-size: 20px; font-weight: 800; padding: 8px 18px; border-radius: 999px; color: #fff; }
    .summary { display: flex; gap: 28px; align-items: center; margin: 24px 0 8px; padding: 18px; border: 1px solid #dfe6e8; border-radius: 12px; background: #f8faf9; }
    .counts { display: grid; grid-template-columns: repeat(4, auto); gap: 22px; }
    .count strong { display: block; font-size: 30px; }
    .count span { font-size: 12px; color: #66737a; text-transform: uppercase; font-weight: 700; }
    .c-pass strong { color: #178457; } .c-fail strong { color: #b23b3b; } .c-skip strong { color: #8a7e57; }
    h2 { font-size: 15px; text-transform: uppercase; letter-spacing: .04em; color: #0f5e56; margin: 28px 0 12px; }
    .step { border: 1px solid #e2e8e6; border-radius: 10px; padding: 14px; margin-bottom: 12px; page-break-inside: avoid; }
    .step-head { display: flex; align-items: center; gap: 12px; }
    .num { width: 28px; height: 28px; border-radius: 8px; background: #eef4f1; color: #0f5e56; font-weight: 800; display: flex; align-items: center; justify-content: center; }
    .step-copy { flex: 1; } .step-copy strong { display: block; } .step-copy small { color: #66737a; }
    .pill { font-weight: 800; font-size: 12px; padding: 5px 12px; border-radius: 999px; text-transform: capitalize; }
    .err { margin-top: 10px; color: #b23b3b; background: #fdeaea; border-radius: 8px; padding: 9px 11px; font-size: 12px; font-family: monospace; }
    .shot { margin-top: 12px; } .shot img { width: 100%; border: 1px solid #dfe6e8; border-radius: 8px; }
    .footer { margin-top: 26px; border-top: 2px solid #dfe6e8; padding-top: 14px; display: flex; justify-content: space-between; align-items: center; }
    .footer .result { font-size: 18px; font-weight: 800; }
  </style></head><body>
    <div class="header">
      <div>
        <h1>${escapeHtml(flowName)}</h1>
        <div class="muted">Run ID: ${escapeHtml(result.runId || "-")}</div>
        <div class="muted">${new Date(result.endedAt).toLocaleString()} &middot; ${escapeHtml(result.browser || "chromium")}${result.environment ? ` &middot; ${escapeHtml(result.environment)}` : ""} &middot; ${formatDuration(result.durationMs)}</div>
      </div>
      <span class="overall" style="background:${overallColor}">${overall}</span>
    </div>

    <div class="summary">
      ${donut(passed, failed, skipped)}
      <div class="counts">
        <div class="count"><strong>${steps.length}</strong><span>Steps</span></div>
        <div class="count c-pass"><strong>${passed}</strong><span>Passed</span></div>
        <div class="count c-fail"><strong>${failed}</strong><span>Failed</span></div>
        <div class="count c-skip"><strong>${skipped}</strong><span>Skipped</span></div>
      </div>
    </div>

    <h2>Step-by-step result</h2>
    ${stepRows || '<p class="muted">No steps recorded.</p>'}

    <div class="footer">
      <span class="muted">AutoPilot QA &middot; automated test report</span>
      <span class="result" style="color:${overallColor}">Test result: ${overall}</span>
    </div>
  </body></html>`;
}

export async function generatePdfReport(runId: string, flowName: string, result: RunResult): Promise<string> {
  const steps = result.stepResults ?? [];
  const images = await Promise.all(steps.map((step) => embedImage(step.screenshotPath)));
  const html = buildHtml(flowName, result, images);

  const runDir = path.join(publicDir, "runs", runId);
  await fs.mkdir(runDir, { recursive: true });
  const filePath = path.join(runDir, "report.pdf");

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.pdf({ path: filePath, format: "A4", printBackground: true, margin: { top: "16px", bottom: "16px", left: "16px", right: "16px" } });
  } finally {
    await browser.close();
  }

  return `/runs/${runId}/report.pdf`;
}
