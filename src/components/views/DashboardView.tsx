"use client";

import { type ChangeEvent, useRef, useState } from "react";
import { Bot, Code2, Copy, Download, ListChecks, Lock, Play, Plus, Trash2, Upload } from "lucide-react";
import { Store } from "@/components/store";
import { LogsPanel } from "@/components/panels";
import { downloadJson, formatDate, StatusBadge, statusFor } from "@/components/shared";

export function DashboardView({
  store,
  openBuilder,
  onExport,
}: {
  store: Store;
  openBuilder: (suiteId: string, caseId: string) => void;
  onExport: (suiteId: string, caseId: string) => void;
}) {
  const { suites, allCases, loading, runningId } = store;
  const cases = allCases.length;
  const steps = suites.reduce((t, s) => t + s.testCases.reduce((ct, c) => ct + c.steps.length, 0), 0);
  const passed = allCases.filter((c) => c.lastRun?.status === "passed").length;

  const [query, setQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const shown = suites.filter(
    (s) =>
      !query ||
      `${s.name} ${s.description ?? ""} ${s.testCases.map((c) => c.name).join(" ")}`.toLowerCase().includes(query.toLowerCase()),
  );

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      try {
        await store.importSuite(JSON.parse(await file.text()));
      } catch {
        store.setNotice("Could not import that file. Make sure it is a suite JSON export.");
      }
    }
    event.target.value = "";
  }

  return (
    <section className="dashboard-grid">
      <div className="metric-strip">
        <div>
          <span>Test suites</span>
          <strong>{suites.length}</strong>
        </div>
        <div>
          <span>Test cases</span>
          <strong>{cases}</strong>
        </div>
        <div>
          <span>Test steps</span>
          <strong>{steps}</strong>
        </div>
        <div>
          <span>Passing cases</span>
          <strong>{passed}</strong>
        </div>
      </div>

      <section className="flow-table">
        <div className="table-heading">
          <div>
            <span className="eyebrow">Repository</span>
            <h2>Test Suites</h2>
          </div>
          <div className="row-actions">
            {loading && <span className="muted">Loading...</span>}
            <input className="repo-filter" value={query} placeholder="Search suites & cases..." onChange={(e) => setQuery(e.target.value)} />
            <button className="ghost-button" type="button" onClick={() => fileRef.current?.click()}>
              <Upload size={15} />
              Import
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
          </div>
        </div>

        {suites.length === 0 && !loading ? (
          <div className="empty-state">
            <Bot size={28} />
            <strong>No test suites yet</strong>
            <span>Create a suite, then add test cases and steps under it.</span>
            <button className="primary-button" type="button" onClick={() => void store.createSuite()}>
              <Plus size={16} />
              Create Test Suite
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="empty-row">No suites match “{query}”.</div>
        ) : (
          shown.map((suite) => (
            <div className="suite-section" key={suite.id}>
              <div className="suite-row-header">
                <div className="flow-main">
                  <span className="eyebrow">Test Suite</span>
                  <strong>
                    {suite.name}
                    {suite.locked && <Lock size={13} className="name-lock" />}
                  </strong>
                  <span>{suite.description || `${suite.testCases.length} test case(s)`}</span>
                </div>
                <div className="suite-counts">
                  <span>{suite.testCases.length} case(s)</span>
                  <strong>{suite.testCases.reduce((t, c) => t + c.steps.length, 0)} step(s)</strong>
                </div>
                <div className="row-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => void store.runSuite(suite.id)}
                    disabled={Boolean(runningId) || suite.testCases.length === 0}
                  >
                    <Play size={15} />
                    {runningId === `suite:${suite.id}` ? "Running" : "Run suite"}
                  </button>
                  <button className="ghost-button" type="button" onClick={() => void store.createCase(suite.id)} disabled={suite.locked}>
                    <ListChecks size={15} />
                    New Case
                  </button>
                  <button className="icon-button" type="button" aria-label="Duplicate suite" onClick={() => void store.duplicateSuite(suite.id)}>
                    <Copy size={16} />
                  </button>
                  <button className="icon-button" type="button" aria-label="Export suite JSON" title="Export suite as JSON" onClick={() => downloadJson(suite.name, suite)}>
                    <Download size={16} />
                  </button>
                  <button className="icon-button danger" type="button" aria-label="Delete suite" onClick={() => void store.deleteSuite(suite.id)} disabled={suite.locked}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {suite.testCases.length === 0 ? (
                <div className="empty-row">No test cases in this suite yet.</div>
              ) : (
                suite.testCases.map((testCase) => (
                  <div className="flow-row case-row" key={testCase.id}>
                    <div className="flow-main">
                      <span className="case-kicker">Test Case</span>
                      <strong>{testCase.name}</strong>
                      <span>{testCase.description || `${testCase.steps.length} step(s)`}</span>
                    </div>
                    <StatusBadge status={runningId === testCase.id ? "running" : statusFor(testCase)} />
                    <div className="flow-date">
                      <span>Last run</span>
                      <strong>{formatDate(testCase.lastRun?.endedAt)}</strong>
                    </div>
                    <div className="row-actions">
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => void store.runCase(suite.id, testCase.id)}
                        disabled={Boolean(runningId)}
                      >
                        <Play size={15} />
                        Run
                      </button>
                      <button className="ghost-button" type="button" onClick={() => openBuilder(suite.id, testCase.id)}>
                        Edit
                      </button>
                      <button className="icon-button" type="button" aria-label="Duplicate case" onClick={() => void store.duplicateCase(suite.id, testCase.id)}>
                        <Copy size={16} />
                      </button>
                      <button className="icon-button" type="button" aria-label="Export test case" onClick={() => onExport(suite.id, testCase.id)}>
                        <Code2 size={16} />
                      </button>
                      <button className="icon-button danger" type="button" aria-label="Delete test case" onClick={() => void store.deleteCase(suite.id, testCase.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ))
        )}
      </section>

      <LogsPanel logs={store.logs} result={store.selectedCase?.lastRun} />
    </section>
  );
}
