"use client";

import { useState } from "react";
import { MousePointerClick, Radar, Save } from "lucide-react";
import { api } from "@/lib/api";
import { LocatorCandidate, ScannedElement, ScannerResult } from "@/lib/types";
import { Store } from "@/components/store";
import { activeVariables, applyVariables, categoryIcon } from "@/components/shared";

function ConfidenceBar({ score }: { score: number }) {
  const tone = score >= 80 ? "var(--success)" : score >= 50 ? "var(--amber)" : "var(--danger)";
  return (
    <div className="confidence">
      <div className="confidence-track">
        <div className="confidence-fill" style={{ width: `${score}%`, background: tone }} />
      </div>
      <strong style={{ color: tone }}>{score}</strong>
    </div>
  );
}

function ElementCard({ element }: { element: ScannedElement }) {
  const Icon = categoryIcon(element.category);
  const props: Array<[string, string | undefined]> = [
    ["Category", element.category],
    ["Tag", element.tagName],
    ["Text", element.text],
    ["ID", element.id],
    ["Name", element.name],
    ["Class", element.className],
    ["ARIA label", element.ariaLabel],
    ["Role", element.role],
    ["Placeholder", element.placeholder],
    ["Title", element.title],
    ["Href", element.href],
    ["Src", element.src],
    ["CSS", element.cssSelector],
    ["Relative XPath", element.relativeXpath],
    ["Full XPath", element.xpath],
    ["Position", element.x !== undefined ? `${element.x}, ${element.y}` : undefined],
    ["Size", element.width !== undefined ? `${element.width} x ${element.height}` : undefined],
    ["Visible", String(element.visible)],
    ["Enabled", String(element.enabled)],
    ["Data attrs", element.dataAttributes ? JSON.stringify(element.dataAttributes) : undefined],
  ];

  return (
    <div className="element-details">
      <div className="element-details-header">
        <span className="eyebrow">
          <Icon size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          {element.category}
        </span>
        <strong>{element.text || element.ariaLabel || element.placeholder || element.cssSelector}</strong>
      </div>

      <div className="best-locator">
        <div>
          <span className="eyebrow">Best locator · {element.bestStrategy}</span>
          <code>{element.recommendedLocator}</code>
        </div>
        <ConfidenceBar score={element.confidenceScore} />
      </div>

      <div>
        <span className="eyebrow">Locator candidates</span>
        <div className="candidate-list">
          {element.candidates.map((candidate: LocatorCandidate) => (
            <div className="candidate-row" key={`${candidate.strategy}-${candidate.value}`}>
              <span className="candidate-strategy">{candidate.strategy}</span>
              <code>{candidate.value}</code>
              <strong>{candidate.confidence}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="property-grid">
        {props
          .filter(([, value]) => Boolean(value))
          .map(([label, value]) => (
            <div className="property-row" key={label}>
              <span>{label}</span>
              <code>{value}</code>
            </div>
          ))}
      </div>
    </div>
  );
}

export function ScannerView({ store }: { store: Store }) {
  const [url, setUrl] = useState("https://example.com");
  const [result, setResult] = useState<ScannerResult | null>(null);
  const [selected, setSelected] = useState<ScannedElement | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"" | "list" | "pick">("");
  const [name, setName] = useState("");
  const [page, setPage] = useState("");
  const [saving, setSaving] = useState(false);

  async function listElements() {
    setBusy("list");
    setError("");
    setNotice("");
    try {
      const { result: payload } = await api.scanList(applyVariables(url, activeVariables(store.settings)));
      setResult(payload);
      setSelected(payload.elements[0] ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scanner failed.");
    } finally {
      setBusy("");
    }
  }

  async function pickElement() {
    setBusy("pick");
    setError("");
    setNotice("Picker window is open. Click one element to capture it.");
    try {
      const { result: payload } = await api.scanPick(applyVariables(url, activeVariables(store.settings)));
      setResult(payload);
      setSelected(payload.element);
      setNotice("Element captured.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Element picker failed.");
      setNotice("");
    } finally {
      setBusy("");
    }
  }

  async function saveObject() {
    if (!selected) return;
    setSaving(true);
    try {
      await store.saveObject({
        name: name.trim() || selected.text || selected.category,
        page: page.trim() || (result?.title || "General"),
        url: result?.url,
        category: selected.category,
        tagName: selected.tagName,
        bestLocator: { type: selected.locatorType, value: selected.selector, strategy: selected.bestStrategy },
        alternates: selected.candidates,
        properties: selected,
      });
      setNotice(`Saved "${name.trim() || selected.text || selected.category}" to the Object Repository.`);
      setName("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save object.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="scanner-layout">
      <section className="scanner-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Web Object Scanner</span>
            <h3>Inspect a page</h3>
          </div>
          <Radar size={20} />
        </div>
        <div className="scanner-form">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" />
          <div className="scanner-actions">
            <button className="primary-button compact" type="button" onClick={pickElement} disabled={Boolean(busy)}>
              <MousePointerClick size={16} />
              {busy === "pick" ? "Waiting" : "Pick element"}
            </button>
            <button className="ghost-button compact" type="button" onClick={listElements} disabled={Boolean(busy)}>
              {busy === "list" ? "Scanning" : "Scan all"}
            </button>
          </div>
        </div>
        {notice && <div className="picker-status">{notice}</div>}
        {error && <div className="inline-error">{error}</div>}
        {result && (
          <div className="scan-results">
            <div className="scan-meta">
              <strong>{result.title || result.url}</strong>
              <span>{result.elements.length} element(s) found</span>
            </div>
            {result.elements.map((element, index) => {
              const Icon = categoryIcon(element.category);
              return (
                <button
                  key={`${element.cssSelector}-${index}`}
                  className={`scan-item ${selected?.cssSelector === element.cssSelector ? "active" : ""}`}
                  type="button"
                  onClick={() => setSelected(element)}
                >
                  <span>
                    <Icon size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
                    {element.category}: {element.text || element.ariaLabel || element.name || element.tagName}
                  </span>
                  <small>
                    {element.bestStrategy} · score {element.confidenceScore}
                  </small>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="scanner-detail">
        {selected ? (
          <>
            <ElementCard element={selected} />
            <div className="save-object-form">
              <span className="eyebrow">Save to Object Repository</span>
              <div className="save-object-fields">
                <label className="field">
                  <span>Object name</span>
                  <input value={name} placeholder="Login Button" onChange={(e) => setName(e.target.value)} />
                </label>
                <label className="field">
                  <span>Page / module</span>
                  <input value={page} placeholder="Login Page" onChange={(e) => setPage(e.target.value)} />
                </label>
              </div>
              <button className="primary-button" type="button" onClick={saveObject} disabled={saving}>
                <Save size={16} />
                {saving ? "Saving" : "Save object"}
              </button>
            </div>
          </>
        ) : (
          <div className="empty-panel">
            <Radar size={22} />
            <strong>No element selected</strong>
            <span>Scan a page, then pick an element to see all automation properties.</span>
          </div>
        )}
      </section>
    </div>
  );
}
