"use client";

import { useEffect, useState } from "react";
import { Globe, Plus, Save, SlidersHorizontal, Trash2 } from "lucide-react";
import { AppSettings, BrowserRunMode, BrowserTarget, Environment, FailureBehavior } from "@/lib/types";
import { Store } from "@/components/store";
import { browserOptions, failureBehaviors, runModeOptions, TextField } from "@/components/shared";

export function SettingsView({ store }: { store: Store }) {
  const [draft, setDraft] = useState<AppSettings>(store.settings);
  const [savingNow, setSavingNow] = useState(false);

  useEffect(() => {
    setDraft(store.settings);
  }, [store.settings]);

  async function save() {
    setSavingNow(true);
    await store.saveSettings(draft);
    setSavingNow(false);
  }

  const mapEnv = (id: string, fn: (env: Environment) => Environment) =>
    setDraft((d) => ({ ...d, environments: d.environments.map((e) => (e.id === id ? fn(e) : e)) }));

  const renameEnv = (id: string, name: string) => mapEnv(id, (e) => ({ ...e, name }));

  const setVarValue = (id: string, key: string, value: string) =>
    mapEnv(id, (e) => ({ ...e, variables: { ...e.variables, [key]: value } }));

  const renameVar = (id: string, oldKey: string, newKey: string) =>
    mapEnv(id, (e) => {
      if (!newKey || newKey === oldKey) return e;
      const variables: Record<string, string> = {};
      for (const [k, v] of Object.entries(e.variables)) variables[k === oldKey ? newKey : k] = v;
      return { ...e, variables };
    });

  const removeVar = (id: string, key: string) =>
    mapEnv(id, (e) => {
      const variables = { ...e.variables };
      delete variables[key];
      return { ...e, variables };
    });

  const addVar = (id: string) =>
    mapEnv(id, (e) => {
      let i = 1;
      let key = "KEY";
      while (key in e.variables) key = `KEY${i++}`;
      return { ...e, variables: { ...e.variables, [key]: "" } };
    });

  const addEnv = () =>
    setDraft((d) => {
      const env: Environment = { id: crypto.randomUUID(), name: `Environment ${d.environments.length + 1}`, variables: {} };
      return { ...d, environments: [...d.environments, env], activeEnvironmentId: d.activeEnvironmentId ?? env.id };
    });

  const removeEnv = (id: string) =>
    setDraft((d) => ({
      ...d,
      environments: d.environments.filter((e) => e.id !== id),
      activeEnvironmentId: d.activeEnvironmentId === id ? d.environments.find((e) => e.id !== id)?.id : d.activeEnvironmentId,
    }));

  return (
    <section className="settings-view">
      <section className="settings-card">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Settings</span>
            <h2>Execution Defaults</h2>
          </div>
          <SlidersHorizontal size={20} />
        </div>

        <div className="settings-form">
          <label className="field">
            <span>Default browser</span>
            <select value={draft.defaultBrowser} onChange={(e) => setDraft({ ...draft, defaultBrowser: e.target.value as BrowserTarget })}>
              {browserOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Default run mode</span>
            <select value={draft.defaultRunMode} onChange={(e) => setDraft({ ...draft, defaultRunMode: e.target.value as BrowserRunMode })}>
              {runModeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Default failure behavior</span>
            <select value={draft.defaultFailureBehavior} onChange={(e) => setDraft({ ...draft, defaultFailureBehavior: e.target.value as FailureBehavior })}>
              {failureBehaviors.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="Default step timeout (ms)"
            type="number"
            value={draft.defaultTimeoutMs}
            onChange={(v) => setDraft({ ...draft, defaultTimeoutMs: Number(v) || 0 })}
          />
          <TextField
            label="Default retries on failure"
            type="number"
            value={draft.defaultRetries}
            onChange={(v) => setDraft({ ...draft, defaultRetries: Number(v) || 0 })}
          />
          <label className="field checkbox-field">
            <input
              type="checkbox"
              checked={draft.screenshotOnFailure}
              onChange={(e) => setDraft({ ...draft, screenshotOnFailure: e.target.checked })}
            />
            <span>Capture screenshot on failure</span>
          </label>
        </div>

        <button className="primary-button" type="button" onClick={save} disabled={savingNow}>
          <Save size={16} />
          {savingNow ? "Saving" : "Save settings"}
        </button>
      </section>

      <section className="settings-card">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Configuration</span>
            <h2>Environments &amp; Variables</h2>
          </div>
          <Globe size={20} />
        </div>

        <p className="field-hint">
          Group variables under an environment (like Postman). Pick the active environment, then use any of its variables
          anywhere as <code>{"{{KEY}}"}</code> — in test steps and the Object Scanner URL. Example: env <code>dev</code> with
          <code>URL</code> = <code>google.com</code> → type <code>{"{{URL}}"}</code>.
        </p>

        <label className="field">
          <span>Active environment</span>
          <select
            value={draft.activeEnvironmentId ?? ""}
            onChange={(e) => setDraft({ ...draft, activeEnvironmentId: e.target.value || undefined })}
          >
            <option value="">— None —</option>
            {draft.environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>
        </label>

        {draft.environments.map((env) => (
          <div className={`env-card ${env.id === draft.activeEnvironmentId ? "active" : ""}`} key={env.id}>
            <div className="env-head">
              <input className="env-name" value={env.name} onChange={(e) => renameEnv(env.id, e.target.value)} placeholder="Environment name (e.g. dev)" />
              <button className="icon-button danger" type="button" aria-label="Delete environment" onClick={() => removeEnv(env.id)}>
                <Trash2 size={16} />
              </button>
            </div>
            <div className="env-vars">
              <div className="env-var-row env-var-head">
                <span>Variable name</span>
                <span>Variable value</span>
                <span />
              </div>
              {Object.keys(env.variables).length === 0 ? (
                <span className="muted" style={{ fontSize: 13 }}>No variables yet.</span>
              ) : (
                Object.entries(env.variables).map(([key, value]) => (
                  <div className="env-var-row" key={key}>
                    <input className="env-key" defaultValue={key} onBlur={(e) => renameVar(env.id, key, e.target.value.trim())} placeholder="URL" />
                    <input className="env-val" value={value} onChange={(e) => setVarValue(env.id, key, e.target.value)} placeholder="google.com" />
                    <button className="icon-button danger" type="button" aria-label="Remove variable" onClick={() => removeVar(env.id, key)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>
            <button className="ghost-button compact" type="button" onClick={() => addVar(env.id)}>
              <Plus size={14} />
              Variable
            </button>
          </div>
        ))}

        <div className="env-actions">
          <button className="ghost-button" type="button" onClick={addEnv}>
            <Plus size={15} />
            Add environment
          </button>
          <button className="primary-button" type="button" onClick={save} disabled={savingNow}>
            <Save size={16} />
            {savingNow ? "Saving" : "Save settings"}
          </button>
        </div>
      </section>

      <section className="settings-card">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Storage</span>
            <h2>Data Persistence</h2>
          </div>
        </div>
        <p className="muted" style={{ lineHeight: 1.6 }}>
          Suites, test cases, steps, saved objects, reports, and settings persist as JSON files in the project{" "}
          <code>data/</code> folder via the API layer. The client talks only to <code>/api/*</code> routes, so the storage
          backend can be swapped for a database later without changing the UI.
        </p>
        <div className="object-meta">
          <span className="object-tag">data/suites.json</span>
          <span className="object-tag">data/objects.json</span>
          <span className="object-tag">data/reports.json</span>
          <span className="object-tag">data/settings.json</span>
        </div>
      </section>
    </section>
  );
}
