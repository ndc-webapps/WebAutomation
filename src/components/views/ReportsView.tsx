"use client";

import { BarChart3, FileDown, FileSpreadsheet, Trash2 } from "lucide-react";
import { Store } from "@/components/store";
import { downloadCsv, formatDate, formatDuration } from "@/components/shared";

export function ReportsView({ store }: { store: Store }) {
  const { reports } = store;

  function exportCsv() {
    const rows: Array<Array<string | number | undefined>> = [
      ["Date", "Suite", "Case", "Status", "Total", "Passed", "Failed", "Skipped", "Duration (ms)", "Browser", "Environment", "Error"],
      ...reports.map((r) => [
        new Date(r.endedAt).toISOString(),
        r.suiteName,
        r.caseName,
        r.status,
        r.totalSteps,
        r.passedSteps,
        r.failedSteps,
        r.skippedSteps,
        r.durationMs,
        r.browser ?? "",
        r.environment ?? "",
        r.error ?? "",
      ]),
    ];
    downloadCsv("autopilot-reports", rows);
  }
  const passed = reports.filter((r) => r.status === "passed").length;
  const failed = reports.filter((r) => r.status === "failed").length;
  const totalSteps = reports.reduce((t, r) => t + r.totalSteps, 0);
  const passedSteps = reports.reduce((t, r) => t + r.passedSteps, 0);

  return (
    <section className="reports-panel">
      <div className="metric-strip">
        <div>
          <span>Total runs</span>
          <strong>{reports.length}</strong>
        </div>
        <div>
          <span>Passed runs</span>
          <strong style={{ color: "var(--success)" }}>{passed}</strong>
        </div>
        <div>
          <span>Failed runs</span>
          <strong style={{ color: "var(--danger)" }}>{failed}</strong>
        </div>
        <div>
          <span>Steps passed</span>
          <strong>
            {passedSteps}/{totalSteps}
          </strong>
        </div>
      </div>

      <section className="flow-table">
        <div className="table-heading">
          <div>
            <span className="eyebrow">History</span>
            <h2>Execution Reports</h2>
          </div>
          {reports.length > 0 && (
            <div className="row-actions">
              <button className="ghost-button" type="button" onClick={exportCsv}>
                <FileSpreadsheet size={15} />
                Export CSV
              </button>
              <button className="ghost-button" type="button" onClick={() => void store.clearReports()}>
                <Trash2 size={15} />
                Clear
              </button>
            </div>
          )}
        </div>

        {reports.length === 0 ? (
          <div className="empty-state">
            <BarChart3 size={28} />
            <strong>No runs yet</strong>
            <span>Run a test case or suite to build the report history.</span>
          </div>
        ) : (
          <div className="report-list">
            {reports.map((record) => (
              <div className={`report-row report-${record.status}`} key={record.id}>
                <div className="report-main">
                  <span className={`status status-${record.status}`}>{record.status}</span>
                  <div>
                    <strong>{record.caseName}</strong>
                    <span className="muted">{record.suiteName}</span>
                  </div>
                </div>
                <div className="report-stats">
                  <span className="ok">{record.passedSteps} passed</span>
                  <span className="bad">{record.failedSteps} failed</span>
                  <span className="muted">{record.skippedSteps} skipped</span>
                </div>
                <div className="report-meta">
                  <span>{formatDuration(record.durationMs)}</span>
                  <span>{record.browser ?? "chromium"}{record.environment ? ` · ${record.environment}` : ""}</span>
                  <span>{formatDate(record.endedAt)}</span>
                </div>
                <div className="report-extra">
                  {record.error && <span className="step-error">{record.error}</span>}
                  {record.reportPath && (
                    <a className="secondary-button compact" href={record.reportPath} target="_blank" rel="noreferrer">
                      <FileDown size={14} />
                      PDF report
                    </a>
                  )}
                  {record.screenshotPath && (
                    <a className="ghost-button compact" href={record.screenshotPath} target="_blank" rel="noreferrer">
                      Screenshot
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
