"use client";

import { useState } from "react";
import { CheckCircle2, ChevronRight, FileDown, MinusCircle, Play, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { RunLog, RunResult } from "@/lib/types";
import { Store } from "@/components/store";
import { LogsPanel } from "@/components/panels";
import { formatDuration, stepIcon } from "@/components/shared";

function StepStatusIcon({ status }: { status?: "passed" | "failed" | "skipped" }) {
  if (status === "passed") return <CheckCircle2 size={16} color="var(--success)" />;
  if (status === "failed") return <XCircle size={16} color="var(--danger)" />;
  if (status === "skipped") return <MinusCircle size={16} color="var(--muted)" />;
  return <ChevronRight size={16} color="var(--muted)" />;
}

export function ExecutionView({ store }: { store: Store }) {
  const { suites, selectedSuite, selectedCase, runningId } = store;
  const [adhoc, setAdhoc] = useState<RunResult | null>(null);
  const [adhocLogs, setAdhocLogs] = useState<RunLog[]>([]);
  const [busy, setBusy] = useState(false);

  const result = adhoc ?? selectedCase?.lastRun;
  const stepResults = result?.stepResults ?? [];

  async function runToHere(index: number) {
    if (!selectedCase) return;
    setBusy(true);
    setAdhocLogs([{ level: "info", message: `Running steps 1-${index + 1}...`, timestamp: new Date().toISOString() }]);
    try {
      const { result: res } = await api.runFlow({
        id: selectedCase.id,
        name: selectedCase.name,
        steps: selectedCase.steps.slice(0, index + 1),
      });
      setAdhoc(res);
      setAdhocLogs(res.logs);
    } catch (e) {
      setAdhocLogs([{ level: "error", message: e instanceof Error ? e.message : "Run failed.", timestamp: new Date().toISOString() }]);
    } finally {
      setBusy(false);
    }
  }

  async function runCase() {
    if (!selectedSuite || !selectedCase) return;
    setAdhoc(null);
    setAdhocLogs([]);
    await store.runCase(selectedSuite.id, selectedCase.id);
  }

  return (
    <section className="execution-grid">
      <section className="execution-main">
        <div className="execution-controls">
          <label className="field">
            <span>Test suite</span>
            <select
              value={selectedSuite?.id ?? ""}
              onChange={(e) => {
                store.setSelectedSuiteId(e.target.value);
                const suite = suites.find((s) => s.id === e.target.value);
                store.setSelectedCaseId(suite?.testCases[0]?.id ?? "");
              }}
            >
              {suites.map((suite) => (
                <option key={suite.id} value={suite.id}>
                  {suite.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Test case</span>
            <select value={selectedCase?.id ?? ""} onChange={(e) => store.setSelectedCaseId(e.target.value)}>
              {selectedSuite?.testCases.map((testCase) => (
                <option key={testCase.id} value={testCase.id}>
                  {testCase.name}
                </option>
              ))}
            </select>
          </label>
          {store.settings.environments.length > 0 && (
            <label className="field">
              <span>Environment</span>
              <select
                value={store.settings.activeEnvironmentId ?? ""}
                onChange={(e) => void store.saveSettings({ activeEnvironmentId: e.target.value || undefined })}
              >
                <option value="">None</option>
                {store.settings.environments.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="execution-buttons">
            <button
              className="secondary-button"
              type="button"
              onClick={() => selectedSuite && void store.runSuite(selectedSuite.id)}
              disabled={Boolean(runningId) || !selectedSuite}
            >
              <Play size={15} />
              Run suite
            </button>
            <button className="primary-button" type="button" onClick={runCase} disabled={Boolean(runningId) || busy || !selectedCase}>
              <Play size={15} />
              {selectedCase && runningId === selectedCase.id ? "Running" : "Run case"}
            </button>
          </div>
        </div>

        {result && (
          <div className="run-summary">
            <span className={`status status-${result.status}`}>{result.status}</span>
            <span>Duration {formatDuration(result.durationMs)}</span>
            <span>{result.browser ?? "chromium"}</span>
            {result.environment && <span className="muted">env: {result.environment}</span>}
            {result.failedStepIndex && <span className="muted">Failed at step {result.failedStepIndex}</span>}
            {result.screenshotPath && (
              <a className="ghost-button compact" href={result.screenshotPath} target="_blank" rel="noreferrer">
                Screenshot
              </a>
            )}
            {result.reportPath && (
              <a className="secondary-button compact" href={result.reportPath} target="_blank" rel="noreferrer">
                <FileDown size={14} />
                PDF report
              </a>
            )}
          </div>
        )}

        <div className="step-status-list">
          {!selectedCase ? (
            <div className="empty-panel">
              <Play size={22} />
              <strong>Select a test case</strong>
              <span>Pick a suite and case, then run it.</span>
            </div>
          ) : (
            selectedCase.steps.map((step, index) => {
              const sr = stepResults.find((item) => item.index === index);
              const Icon = stepIcon(step.type);
              return (
                <div className={`step-status-row ${sr?.status ?? ""}`} key={step.id}>
                  <StepStatusIcon status={sr?.status} />
                  <div className="step-index">{index + 1}</div>
                  <Icon size={16} />
                  <div className="step-status-copy">
                    <strong>{step.label || step.type}</strong>
                    {sr?.error && <span className="step-error">{sr.error}</span>}
                  </div>
                  <span className="muted">{sr ? formatDuration(sr.durationMs) : ""}</span>
                  <button className="ghost-button compact" type="button" onClick={() => runToHere(index)} disabled={busy || Boolean(runningId)}>
                    Run to here
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      <LogsPanel logs={adhocLogs.length ? adhocLogs : store.logs} result={result} />
    </section>
  );
}
