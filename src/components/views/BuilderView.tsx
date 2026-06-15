"use client";

import { useState } from "react";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Circle,
  Code2,
  Copy,
  FolderOpen,
  FolderPlus,
  GripVertical,
  ListChecks,
  Lock,
  Unlock,
  Pencil,
  Play,
  Plus,
  Save,
  Trash2,
  Video,
} from "lucide-react";
import { api } from "@/lib/api";
import { AutomationStep } from "@/lib/types";
import { Store } from "@/components/store";
import { LogsPanel, StepSettings } from "@/components/panels";
import { activeVariables, applyVariables, StatusBadge, statusFor, stepIcon, stepIssues, stepSummary, stepTemplates } from "@/components/shared";

function SortableStep({
  step,
  index,
  selected,
  onSelect,
  onDelete,
  onDuplicate,
}: {
  step: AutomationStep;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: step.id });
  const Icon = stepIcon(step.type);
  const issues = stepIssues(step);
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flow-step ${selected ? "selected" : ""} ${isDragging ? "dragging" : ""}`}
      onClick={onSelect}
    >
      <button className="icon-button drag-handle" type="button" aria-label="Drag step" {...attributes} {...listeners}>
        <GripVertical size={16} />
      </button>
      <div className="step-index">{index + 1}</div>
      <div className="step-icon">
        <Icon size={18} />
      </div>
      <div className="step-copy">
        <strong>{step.label || step.type}</strong>
        <span>{stepSummary(step)}</span>
        {issues.length > 0 && (
          <span className="step-warn">
            <AlertTriangle size={12} />
            {issues.join(" · ")}
          </span>
        )}
      </div>
      <button
        className="icon-button"
        type="button"
        aria-label="Duplicate step"
        onClick={(event) => {
          event.stopPropagation();
          onDuplicate();
        }}
      >
        <Copy size={15} />
      </button>
      <button
        className="icon-button danger"
        type="button"
        aria-label="Delete step"
        onClick={(event) => {
          event.stopPropagation();
          onDelete();
        }}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

type EditState = { kind: "suite" | "case"; suiteId: string; id: string; value: string } | null;

function Tree({ store }: { store: Store }) {
  const { suites, selectedSuiteId, selectedCaseId, runningId } = store;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<EditState>(null);

  const selectedSuiteLocked = Boolean(suites.find((s) => s.id === selectedSuiteId)?.locked);
  const toggle = (id: string) => setCollapsed((c) => ({ ...c, [id]: !c[id] }));

  const commitEdit = () => {
    if (!editing) return;
    const name = editing.value.trim();
    if (name) {
      if (editing.kind === "suite") void store.commitSuiteMeta(editing.id, { name });
      else void store.commitCaseMeta(editing.suiteId, editing.id, { name });
    }
    setEditing(null);
  };

  const renameInput = (value: string) => (
    <input
      className="tree-rename"
      autoFocus
      value={value}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => setEditing((prev) => (prev ? { ...prev, value: e.target.value } : prev))}
      onBlur={commitEdit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commitEdit();
        if (e.key === "Escape") setEditing(null);
      }}
    />
  );

  return (
    <section className="structure-tree">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Hierarchy</span>
          <h3>Suites &amp; Cases</h3>
        </div>
      </div>
      <div className="structure-actions">
        <button className="ghost-button compact" type="button" onClick={() => void store.createSuite()}>
          <FolderPlus size={15} />
          Suite
        </button>
        <button
          className="ghost-button compact"
          type="button"
          onClick={() => void store.createCase(selectedSuiteId)}
          disabled={!selectedSuiteId || selectedSuiteLocked}
        >
          <ListChecks size={15} />
          Case
        </button>
      </div>
      <div className="suite-tree-list">
        {suites.map((suite) => {
          const isCollapsed = collapsed[suite.id];
          const locked = Boolean(suite.locked);
          const isActiveSuite = selectedSuiteId === suite.id;
          return (
            <div className="suite-tree-group" key={suite.id}>
              <div className="suite-tree-suite-row">
                <button className="tree-toggle" type="button" aria-label="Collapse suite" onClick={() => toggle(suite.id)}>
                  {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                </button>
                <button
                  className={`suite-tree-suite ${isActiveSuite ? "active" : ""}`}
                  type="button"
                  onClick={() => {
                    store.setSelectedSuiteId(suite.id);
                    store.setSelectedCaseId(suite.testCases[0]?.id ?? "");
                  }}
                >
                  <FolderOpen size={16} />
                  <span>
                    {editing?.kind === "suite" && editing.id === suite.id ? (
                      renameInput(editing.value)
                    ) : (
                      <>
                        <strong>
                          {suite.name}
                          {locked && <Lock size={12} className="name-lock" />}
                        </strong>
                        <small>{suite.testCases.length} case(s)</small>
                      </>
                    )}
                  </span>
                </button>
              </div>

              {isActiveSuite && (
                <div className="tree-suite-actions">
                  <button
                    className={`tree-mini ${locked ? "locked" : ""}`}
                    type="button"
                    title={locked ? "Unlock suite" : "Lock suite"}
                    onClick={() => store.toggleSuiteLock(suite.id, !locked)}
                  >
                    {locked ? <Lock size={15} /> : <Unlock size={15} />}
                  </button>
                  <button className="tree-mini" type="button" title="Add case" disabled={locked} onClick={() => void store.createCase(suite.id)}>
                    <Plus size={15} />
                  </button>
                  <button
                    className="tree-mini"
                    type="button"
                    title="Rename suite"
                    disabled={locked}
                    onClick={() => setEditing({ kind: "suite", suiteId: suite.id, id: suite.id, value: suite.name })}
                  >
                    <Pencil size={14} />
                  </button>
                  <button className="tree-mini" type="button" title="Clone suite" onClick={() => void store.duplicateSuite(suite.id)}>
                    <Copy size={14} />
                  </button>
                  <button className="tree-mini danger" type="button" title="Delete suite" disabled={locked} onClick={() => void store.deleteSuite(suite.id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              )}

              {!isCollapsed && (
                <div className="suite-tree-cases">
                  {suite.testCases.length === 0 ? (
                    <span className="tree-empty">No test cases yet</span>
                  ) : (
                    suite.testCases.map((testCase) => {
                      const activeCase = selectedCaseId === testCase.id && isActiveSuite;
                      return (
                        <div key={testCase.id}>
                          <button
                            className={`suite-tree-case ${activeCase ? "active" : ""}`}
                            type="button"
                            onClick={() => {
                              store.setSelectedSuiteId(suite.id);
                              store.setSelectedCaseId(testCase.id);
                            }}
                          >
                            {editing?.kind === "case" && editing.id === testCase.id ? (
                              renameInput(editing.value)
                            ) : (
                              <span>{testCase.name}</span>
                            )}
                            <StatusBadge status={runningId === testCase.id ? "running" : statusFor(testCase)} />
                          </button>
                          {activeCase && (
                            <div className="tree-case-actions">
                              <button
                                className="tree-mini"
                                type="button"
                                title="Rename case"
                                disabled={locked}
                                onClick={() => setEditing({ kind: "case", suiteId: suite.id, id: testCase.id, value: testCase.name })}
                              >
                                <Pencil size={14} />
                              </button>
                              <button className="tree-mini" type="button" title="Clone case" disabled={locked} onClick={() => void store.duplicateCase(suite.id, testCase.id)}>
                                <Copy size={14} />
                              </button>
                              <button className="tree-mini danger" type="button" title="Delete case" disabled={locked} onClick={() => void store.deleteCase(suite.id, testCase.id)}>
                                <Trash2 size={15} />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function BuilderView({ store, onExport }: { store: Store; onExport: (suiteId: string, caseId: string) => void }) {
  const { selectedSuite, selectedCase, selectedStep, objects, runningId, saving } = store;
  const locked = Boolean(selectedSuite?.locked);
  const issueCount = selectedCase ? selectedCase.steps.filter((step) => stepIssues(step).length > 0).length : 0;
  const [recordUrl, setRecordUrl] = useState("https://example.com");
  const [recording, setRecording] = useState(false);
  const [recordError, setRecordError] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      store.reorderSteps(String(active.id), String(over.id));
    }
  }

  async function startRecording() {
    setRecording(true);
    setRecordError("");
    try {
      const { steps } = await api.record(applyVariables(recordUrl, activeVariables(store.settings)));
      if (!steps.length) {
        setRecordError("No actions were recorded.");
        return;
      }
      await store.createCase(selectedSuite?.id, steps, "Recorded test case");
      store.setNotice(`Recorded ${steps.length} step(s) into a new test case.`);
    } catch (e) {
      setRecordError(e instanceof Error ? e.message : "Recorder failed.");
    } finally {
      setRecording(false);
    }
  }

  return (
    <section className="builder-grid">
      <aside className="blocks-panel">
        <Tree store={store} />
        <div className="library-divider" />
        <fieldset className="lock-fieldset" disabled={locked}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Recorder</span>
              <h3>Record a flow</h3>
            </div>
          </div>
          <div className="recorder-box">
            <input value={recordUrl} onChange={(e) => setRecordUrl(e.target.value)} placeholder="https://example.com" />
            <button className="secondary-button" type="button" onClick={startRecording} disabled={recording}>
              <Video size={16} />
              {recording ? "Recording... close browser to finish" : "Start recording"}
            </button>
            {recordError && <div className="inline-error">{recordError}</div>}
            <small className="muted">A browser opens. Interact, then close it to convert actions into steps.</small>
          </div>
          <div className="library-divider" />
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Blocks</span>
              <h3>Step Library</h3>
            </div>
          </div>
          <div className="block-list">
            {stepTemplates.map((template) => {
              const Icon = template.icon;
              return (
                <button className="block-button" type="button" key={template.type} onClick={() => store.addStep(template.type)}>
                  <Icon size={18} />
                  <span>
                    <strong>{template.label}</strong>
                    <small>{template.hint}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </aside>

      <section className={`canvas-panel ${locked ? "locked" : ""}`}>
        {selectedSuite ? (
          <>
            <div className="suite-editor">
              <label className="field">
                <span>Test suite</span>
                <input
                  value={selectedSuite.name}
                  readOnly={locked}
                  onChange={(e) => store.patchSuiteLocal(selectedSuite.id, { name: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Suite description</span>
                <input
                  value={selectedSuite.description ?? ""}
                  readOnly={locked}
                  placeholder="Release, feature, or journey covered by this suite"
                  onChange={(e) => store.patchSuiteLocal(selectedSuite.id, { description: e.target.value })}
                />
              </label>
            </div>

            {locked && (
              <div className="lock-banner">
                <Lock size={15} />
                <span>This suite is locked to prevent changes. Unlock to edit.</span>
                <button className="ghost-button compact" type="button" onClick={() => store.toggleSuiteLock(selectedSuite.id, false)}>
                  <Unlock size={14} />
                  Unlock
                </button>
              </div>
            )}

            <div className="canvas-header">
              <div className="title-fields">
                {selectedCase ? (
                  <>
                    <span className="eyebrow">Test Case</span>
                    <input
                      className="flow-name-input"
                      value={selectedCase.name}
                      readOnly={locked}
                      onChange={(e) => store.patchCaseLocal(selectedSuite.id, selectedCase.id, { name: e.target.value })}
                    />
                    <input
                      className="flow-description-input"
                      value={selectedCase.description ?? ""}
                      readOnly={locked}
                      placeholder="What should this test case prove?"
                      onChange={(e) => store.patchCaseLocal(selectedSuite.id, selectedCase.id, { description: e.target.value })}
                    />
                  </>
                ) : (
                  <div>
                    <span className="eyebrow">Test Case</span>
                    <h2>No test case selected</h2>
                  </div>
                )}
              </div>
              <div className="canvas-actions">
                <button className="ghost-button" type="button" onClick={() => selectedCase && void store.duplicateCase(selectedSuite.id, selectedCase.id)} disabled={!selectedCase}>
                  <Copy size={15} />
                  Duplicate
                </button>
                <button className="secondary-button" type="button" onClick={() => selectedCase && onExport(selectedSuite.id, selectedCase.id)} disabled={!selectedCase}>
                  <Code2 size={16} />
                  Export
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => selectedCase && void store.runCase(selectedSuite.id, selectedCase.id)}
                  disabled={Boolean(runningId) || !selectedCase}
                >
                  <Play size={16} />
                  {selectedCase && runningId === selectedCase.id ? "Running" : "Run"}
                </button>
                <button className="primary-button" type="button" onClick={() => void store.saveSuite(selectedSuite.id)} disabled={saving || locked}>
                  <Save size={16} />
                  {saving ? "Saving" : "Save Suite"}
                </button>
              </div>
            </div>

            {selectedCase && issueCount > 0 && (
              <div className="issue-banner">
                <AlertTriangle size={15} />
                <span>
                  {issueCount} step{issueCount > 1 ? "s" : ""} need attention before this test runs cleanly.
                </span>
              </div>
            )}

            {selectedCase ? (
              <fieldset className="lock-fieldset" disabled={locked}>
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={selectedCase.steps.map((step) => step.id)} strategy={verticalListSortingStrategy}>
                    <div className="flow-canvas">
                      {selectedCase.steps.length === 0 ? (
                        <div className="empty-state">
                          <Plus size={26} />
                          <strong>Add your first step</strong>
                          <span>Use the step library to build this test case.</span>
                        </div>
                      ) : (
                        selectedCase.steps.map((step, index) => (
                          <SortableStep
                            key={step.id}
                            step={step}
                            index={index}
                            selected={selectedStep?.id === step.id}
                            onSelect={() => store.setSelectedStepId(step.id)}
                            onDelete={() => store.deleteStep(step.id)}
                            onDuplicate={() => store.duplicateStep(step.id)}
                          />
                        ))
                      )}
                    </div>
                  </SortableContext>
                </DndContext>
              </fieldset>
            ) : (
              <div className="flow-canvas">
                <div className="empty-state">
                  <ListChecks size={26} />
                  <strong>Create a test case</strong>
                  <span>Steps are saved inside test cases under the selected suite.</span>
                  <button className="primary-button" type="button" onClick={() => void store.createCase(selectedSuite.id)} disabled={locked}>
                    <Plus size={16} />
                    New Test Case
                  </button>
                </div>
              </div>
            )}

            <LogsPanel logs={store.logs} result={selectedCase?.lastRun} />
          </>
        ) : (
          <div className="empty-state">
            <FolderPlus size={28} />
            <strong>Create a test suite first</strong>
            <span>A suite contains test cases, and each test case contains saved automation steps.</span>
            <button className="primary-button" type="button" onClick={() => void store.createSuite()}>
              <Plus size={16} />
              New Test Suite
            </button>
          </div>
        )}
      </section>

      <aside className="settings-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Settings</span>
            <h3>Selected Step</h3>
          </div>
        </div>
        {selectedCase ? (
          <fieldset className="lock-fieldset" disabled={locked}>
            <StepSettings step={selectedStep} objects={objects} onChange={store.updateStep} />
            <div className="library-divider" />
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Smart insert</span>
                <h3>From saved object</h3>
              </div>
            </div>
            {objects.length === 0 ? (
              <span className="muted" style={{ fontSize: 13 }}>
                Save objects in the scanner to insert smart steps here.
              </span>
            ) : (
              <div className="object-insert-list">
                {objects.slice(0, 12).map((object) => (
                  <button className="block-button" type="button" key={object.id} onClick={() => store.addStepFromObject(object)}>
                    <Circle size={14} />
                    <span>
                      <strong>{object.name}</strong>
                      <small>{object.category} · {object.page}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        ) : (
          <div className="empty-panel">
            <Activity size={22} />
            <strong>No test case</strong>
            <span>Create or select a test case before editing step settings.</span>
          </div>
        )}
      </aside>
    </section>
  );
}
