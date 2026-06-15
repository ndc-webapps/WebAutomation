"use client";

import { useState } from "react";
import { Database, Save, Trash2 } from "lucide-react";
import { WebObject } from "@/lib/types";
import { Store } from "@/components/store";
import { categoryIcon, formatDate } from "@/components/shared";

function ObjectRow({ object, store }: { object: WebObject; store: Store }) {
  const [name, setName] = useState(object.name);
  const [page, setPage] = useState(object.page);
  const Icon = categoryIcon(object.category);
  const dirty = name !== object.name || page !== object.page;

  return (
    <div className="object-card">
      <div className="object-head">
        <span className="object-icon">
          <Icon size={18} />
        </span>
        <div className="object-fields">
          <input className="object-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Object name" />
          <input className="object-page" value={page} onChange={(e) => setPage(e.target.value)} placeholder="Page / module" />
        </div>
        <div className="row-actions">
          <button
            className="ghost-button compact"
            type="button"
            disabled={!dirty}
            onClick={() => void store.renameObject(object.id, name.trim() || object.name, page.trim() || object.page)}
          >
            <Save size={14} />
            Save
          </button>
          <button className="icon-button danger" type="button" aria-label="Delete object" onClick={() => void store.removeObject(object.id)}>
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      <div className="object-meta">
        <span className="object-tag">{object.category}</span>
        <span className="object-tag">{object.tagName}</span>
        <span className="object-tag">{object.alternates.length} locators</span>
        <span className="object-tag">Scanned {formatDate(object.lastScannedAt)}</span>
      </div>
      <div className="object-locator">
        <span className="eyebrow">Best locator · {object.bestLocator.strategy}</span>
        <code>{object.bestLocator.value || "—"}</code>
      </div>
      {object.url && <div className="object-url">{object.url}</div>}
    </div>
  );
}

export function RepositoryView({ store }: { store: Store }) {
  const { objects } = store;
  const [filter, setFilter] = useState("");
  const visible = objects.filter(
    (object) =>
      !filter ||
      `${object.name} ${object.page} ${object.category} ${object.tagName}`.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <section className="repository-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Object Repository</span>
          <h2>Saved Web Objects</h2>
        </div>
        <input className="repo-filter" value={filter} placeholder="Filter objects..." onChange={(e) => setFilter(e.target.value)} />
      </div>

      {objects.length === 0 ? (
        <div className="empty-state">
          <Database size={28} />
          <strong>No saved objects</strong>
          <span>Open the Object Scanner, pick an element, and save it here to reuse in test steps.</span>
        </div>
      ) : (
        <div className="object-grid">
          {visible.map((object) => (
            <ObjectRow key={object.id} object={object} store={store} />
          ))}
        </div>
      )}
    </section>
  );
}
