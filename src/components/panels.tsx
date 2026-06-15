"use client";

import { Copy, Link2, Pencil, XCircle } from "lucide-react";
import {
  AutomationStep,
  BrowserRunMode,
  BrowserTarget,
  BrowserWindowAction,
  FailureBehavior,
  LocatorType,
  RunLog,
  RunResult,
  ScrollTarget,
  WebObject,
} from "@/lib/types";
import {
  browserOptions,
  browserWindowActions,
  failureBehaviors,
  keyboardKeyOptions,
  locatorTypes,
  runModeOptions,
  scrollTargets,
  TextField,
} from "@/components/shared";

const interactiveTypes = ["click", "type", "select", "hover", "upload", "assertElement", "assertValue", "keyboard"];
const assertableTypes = ["assertText", "assertUrl", "assertTitle", "assertValue", "scroll"];

export function StepSettings({
  step,
  objects,
  onChange,
}: {
  step?: AutomationStep;
  objects: WebObject[];
  onChange: (step: AutomationStep) => void;
}) {
  if (!step) {
    return (
      <div className="empty-panel">
        <Pencil size={22} />
        <strong>Select a step</strong>
        <span>Choose a block in the canvas to edit its settings.</span>
      </div>
    );
  }

  const patch = (input: Partial<AutomationStep>) => onChange({ ...step, ...input });
  const linkedObject = objects.find((object) => object.id === step.objectId);
  const showLocator =
    (interactiveTypes.includes(step.type) || (step.type === "scroll" && step.scrollTo === "element") || (step.type === "assertText" && Boolean(step.selector))) &&
    !linkedObject;
  const selectedKey = keyboardKeyOptions.includes(step.key || "") ? step.key || "Enter" : "Custom";
  const supportsObject = interactiveTypes.includes(step.type);
  const supportsFailure = interactiveTypes.includes(step.type) || assertableTypes.includes(step.type) || step.type === "goto";

  return (
    <div className="settings-stack">
      <TextField label="Step name" value={step.label} onChange={(label) => patch({ label })} />

      {step.type === "goto" && (
        <>
          <label className="field">
            <span>Browser</span>
            <select value={step.browser ?? "chromium"} onChange={(e) => patch({ browser: e.target.value as BrowserTarget })}>
              {browserOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Run mode</span>
            <select value={step.runMode ?? "visible"} onChange={(e) => patch({ runMode: e.target.value as BrowserRunMode })}>
              {runModeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <TextField label="Website URL or search" value={step.url} placeholder="google.com" onChange={(url) => patch({ url })} />
        </>
      )}

      {supportsObject && (
        <label className="field">
          <span>Use saved object (optional)</span>
          <select value={step.objectId ?? ""} onChange={(e) => patch({ objectId: e.target.value || undefined })}>
            <option value="">— Manual locator —</option>
            {objects.map((object) => (
              <option key={object.id} value={object.id}>
                {object.name} ({object.page})
              </option>
            ))}
          </select>
        </label>
      )}

      {linkedObject && (
        <div className="picker-status" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link2 size={15} />
          <span style={{ overflowWrap: "anywhere" }}>
            Linked to <strong>{linkedObject.name}</strong> · {linkedObject.bestLocator.strategy}: {linkedObject.bestLocator.value}
          </span>
        </div>
      )}

      {showLocator && (
        <>
          <label className="field">
            <span>Locator type</span>
            <select value={step.locatorType ?? "css"} onChange={(e) => patch({ locatorType: e.target.value as LocatorType })}>
              {locatorTypes.map((t) => (
                <option key={t} value={t}>
                  {t.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          {step.locatorType === "role" ? (
            <>
              <TextField label="Role" value={step.role} placeholder="button" onChange={(role) => patch({ role })} />
              <TextField label="Accessible name" value={step.name} placeholder="Login" onChange={(name) => patch({ name })} />
            </>
          ) : (
            <TextField
              label={step.locatorType === "text" ? "Text target" : step.locatorType === "xpath" ? "XPath" : "Selector"}
              value={step.locatorType === "text" ? step.text || step.selector : step.selector}
              placeholder={step.locatorType === "xpath" ? "//*[@id='login']" : "#login"}
              onChange={(value) => patch(step.locatorType === "text" ? { text: value, selector: value } : { selector: value })}
            />
          )}
        </>
      )}

      {step.type === "type" && (
        <TextField label="Text to type" value={step.value} placeholder="testuser" onChange={(value) => patch({ value })} />
      )}

      {step.type === "assertUrl" && (
        <TextField label="Expected URL contains" value={step.text} placeholder="/dashboard" onChange={(text) => patch({ text })} />
      )}

      {step.type === "assertTitle" && (
        <TextField label="Expected title contains" value={step.text} placeholder="Dashboard" onChange={(text) => patch({ text })} />
      )}

      {step.type === "assertValue" && (
        <TextField label="Expected value" value={step.value} placeholder="testuser" onChange={(value) => patch({ value })} />
      )}

      {step.type === "select" && (
        <>
          <TextField label="Option value" value={step.optionValue} placeholder="us" onChange={(optionValue) => patch({ optionValue })} />
          <TextField label="Or option label" value={step.optionLabel} placeholder="United States" onChange={(optionLabel) => patch({ optionLabel })} />
        </>
      )}

      {step.type === "scroll" && (
        <>
          <label className="field">
            <span>Scroll to</span>
            <select value={step.scrollTo ?? "bottom"} onChange={(e) => patch({ scrollTo: e.target.value as ScrollTarget })}>
              {scrollTargets.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          {(!step.scrollTo || step.scrollTo === "bottom" || step.scrollTo === "top") && (
            <TextField label="Wheel amount (px)" type="number" value={step.scrollY} placeholder="600" onChange={(v) => patch({ scrollY: Number(v) || 0 })} />
          )}
        </>
      )}

      {step.type === "upload" && (
        <TextField label="Absolute file path" value={step.filePath} placeholder="C:\\Users\\me\\file.pdf" onChange={(filePath) => patch({ filePath })} />
      )}

      {step.type === "wait" && (
        <TextField label="Duration (ms)" type="number" value={step.ms} onChange={(ms) => patch({ ms: Number(ms) || 0 })} />
      )}

      {step.type === "keyboard" && (
        <>
          <label className="field">
            <span>Key</span>
            <select value={selectedKey} onChange={(e) => patch({ key: e.target.value === "Custom" ? "" : e.target.value })}>
              {keyboardKeyOptions.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </label>
          {selectedKey === "Custom" && (
            <TextField label="Custom key" value={step.key} placeholder="Control+A" onChange={(key) => patch({ key })} />
          )}
        </>
      )}

      {step.type === "browserWindow" && (
        <label className="field">
          <span>Window action</span>
          <select value={step.windowAction ?? "maximize"} onChange={(e) => patch({ windowAction: e.target.value as BrowserWindowAction })}>
            {browserWindowActions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {step.type === "assertText" && (
        <>
          <TextField label="Expected text" value={step.text} placeholder="Dashboard" onChange={(text) => patch({ text })} />
          <TextField
            label="Optional container selector"
            value={step.selector}
            placeholder="#main"
            onChange={(selector) => patch({ selector, locatorType: selector ? step.locatorType ?? "css" : undefined })}
          />
        </>
      )}

      {step.type === "screenshot" && (
        <TextField label="Screenshot file name" value={step.screenshotName} placeholder="proof.png" onChange={(screenshotName) => patch({ screenshotName })} />
      )}

      {step.type !== "wait" && (
        <TextField
          label="Wait before this step (ms)"
          type="number"
          value={step.waitBefore}
          placeholder="0"
          onChange={(v) => patch({ waitBefore: Number(v) || undefined })}
        />
      )}

      {supportsFailure && (
        <>
          <label className="field">
            <span>On failure</span>
            <select value={step.failureBehavior ?? "stop"} onChange={(e) => patch({ failureBehavior: e.target.value as FailureBehavior })}>
              {failureBehaviors.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <TextField label="Timeout (ms)" type="number" value={step.timeoutMs} placeholder="10000" onChange={(v) => patch({ timeoutMs: Number(v) || undefined })} />
          <TextField label="Retries on failure" type="number" value={step.retries} placeholder="0" onChange={(v) => patch({ retries: Number(v) || undefined })} />
        </>
      )}

      <p className="field-hint">
        Tip: insert <code>{"{{KEY}}"}</code> to pull a saved variable (set them in Settings).
      </p>
    </div>
  );
}

export function LogsPanel({ logs, result }: { logs: RunLog[]; result?: RunResult }) {
  const visibleLogs = logs.length ? logs : result?.logs ?? [];
  return (
    <section className="logs-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Execution</span>
          <h3>Runner Logs</h3>
        </div>
        {result?.screenshotPath && (
          <a href={result.screenshotPath} target="_blank" rel="noreferrer" className="ghost-button">
            Open screenshot
          </a>
        )}
      </div>
      <div className="log-console">
        {visibleLogs.length === 0 ? (
          <span className="muted">Run a test to see Playwright execution output.</span>
        ) : (
          visibleLogs.map((entry, index) => (
            <div className={`log-line log-${entry.level}`} key={`${entry.timestamp}-${index}`}>
              <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
              <p>{entry.message}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export function ExportPanel({ code, onClose }: { code: string; onClose: () => void }) {
  return (
    <div className="export-modal" role="dialog" aria-modal="true">
      <div className="export-card">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Export</span>
            <h3>Playwright Code</h3>
          </div>
          <button className="icon-button" type="button" aria-label="Close export" onClick={onClose}>
            <XCircle size={18} />
          </button>
        </div>
        <pre>{code}</pre>
        <button className="secondary-button" type="button" onClick={() => navigator.clipboard?.writeText(code)}>
          <Copy size={16} />
          Copy code
        </button>
      </div>
    </div>
  );
}
