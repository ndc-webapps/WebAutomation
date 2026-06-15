"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { api } from "@/lib/api";
import {
  AppSettings,
  AutomationStep,
  LocatorType,
  RunLog,
  RunRecord,
  ScannedElement,
  StepType,
  TestCase,
  TestSuite,
  WebObject,
  defaultSettings,
} from "@/lib/types";
import { elementLocatorPatch, newStep, smartStepForCategory } from "@/components/shared";

function errorLog(message: string): RunLog {
  return { level: "error", message, timestamp: new Date().toISOString() };
}

export function useAutomationStore() {
  const [suites, setSuites] = useState<TestSuite[]>([]);
  const [objects, setObjects] = useState<WebObject[]>([]);
  const [reports, setReports] = useState<RunRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);

  const [selectedSuiteId, setSelectedSuiteId] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [selectedStepId, setSelectedStepId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningId, setRunningId] = useState("");
  const [logs, setLogs] = useState<RunLog[]>([]);
  const [notice, setNotice] = useState("");
  const [confirmState, setConfirmState] = useState<{ message: string; resolve: (value: boolean) => void } | null>(null);

  const confirm = (message: string) => new Promise<boolean>((resolve) => setConfirmState({ message, resolve }));
  const closeConfirm = (value: boolean) => {
    setConfirmState((current) => {
      current?.resolve(value);
      return null;
    });
  };

  const allCases = useMemo(
    () => suites.flatMap((suite) => suite.testCases.map((testCase) => ({ ...testCase, suiteId: suite.id }))),
    [suites],
  );
  const selectedSuite = useMemo(
    () => suites.find((suite) => suite.id === selectedSuiteId) ?? suites[0],
    [suites, selectedSuiteId],
  );
  const selectedCase = useMemo(
    () => selectedSuite?.testCases.find((testCase) => testCase.id === selectedCaseId) ?? selectedSuite?.testCases[0],
    [selectedSuite, selectedCaseId],
  );
  const selectedStep = selectedCase?.steps.find((step) => step.id === selectedStepId) ?? selectedCase?.steps[0];

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [suiteRes, objectRes, reportRes, settingsRes] = await Promise.all([
        api.listSuites(),
        api.listObjects(),
        api.listReports(),
        api.getSettings(),
      ]);
      setSuites(suiteRes.suites ?? []);
      setObjects(objectRes.objects ?? []);
      setReports(reportRes.reports ?? []);
      setSettings(settingsRes.settings ?? defaultSettings);
    } catch (error) {
      setLogs([errorLog(error instanceof Error ? error.message : "Could not load data.")]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Keep selections valid.
  useEffect(() => {
    if (suites.length && !suites.some((suite) => suite.id === selectedSuiteId)) {
      setSelectedSuiteId(suites[0].id);
    }
  }, [suites, selectedSuiteId]);

  useEffect(() => {
    if (!selectedSuite) {
      if (selectedCaseId) setSelectedCaseId("");
      return;
    }
    if (selectedSuite.testCases.length && !selectedSuite.testCases.some((tc) => tc.id === selectedCaseId)) {
      setSelectedCaseId(selectedSuite.testCases[0].id);
    }
    if (!selectedSuite.testCases.length && selectedCaseId) {
      setSelectedCaseId("");
    }
  }, [selectedSuite, selectedCaseId]);

  useEffect(() => {
    if (selectedCase?.steps.length && !selectedCase.steps.some((step) => step.id === selectedStepId)) {
      setSelectedStepId(selectedCase.steps[0].id);
    }
    if (!selectedCase?.steps.length && selectedStepId) {
      setSelectedStepId("");
    }
  }, [selectedCase, selectedStepId]);

  const replaceSuite = (next: TestSuite) =>
    setSuites((current) => current.map((suite) => (suite.id === next.id ? next : suite)));

  /* ----- local mutations (saved on Save) ----- */
  const patchSuiteLocal = (suiteId: string, input: Partial<TestSuite>) =>
    setSuites((current) =>
      current.map((suite) =>
        suite.id === suiteId ? { ...suite, ...input, id: suiteId, updatedAt: new Date().toISOString() } : suite,
      ),
    );

  const patchCaseLocal = (suiteId: string, caseId: string, input: Partial<TestCase>) =>
    setSuites((current) =>
      current.map((suite) =>
        suite.id === suiteId
          ? {
              ...suite,
              updatedAt: new Date().toISOString(),
              testCases: suite.testCases.map((tc) =>
                tc.id === caseId ? { ...tc, ...input, id: caseId, suiteId, updatedAt: new Date().toISOString() } : tc,
              ),
            }
          : suite,
      ),
    );

  const updateStep = (next: AutomationStep) => {
    if (!selectedSuite || !selectedCase) return;
    patchCaseLocal(selectedSuite.id, selectedCase.id, {
      steps: selectedCase.steps.map((step) => (step.id === next.id ? next : step)),
    });
  };

  const addStep = (type: StepType) => {
    if (!selectedSuite || !selectedCase) return;
    const step = newStep(type);
    patchCaseLocal(selectedSuite.id, selectedCase.id, { steps: [...selectedCase.steps, step] });
    setSelectedStepId(step.id);
  };

  const deleteStep = async (stepId: string) => {
    if (!selectedSuite || !selectedCase) return;
    if (!(await confirm("Delete this step?"))) return;
    const next = selectedCase.steps.filter((step) => step.id !== stepId);
    patchCaseLocal(selectedSuite.id, selectedCase.id, { steps: next });
    setSelectedStepId(next[0]?.id ?? "");
  };

  const addStepFromObject = (object: WebObject) => {
    if (!selectedSuite || !selectedCase) return;
    const type = smartStepForCategory(object.category);
    const verb =
      type === "type" ? "Type into" : type === "select" ? "Select in" : type === "assertText" ? "Verify text in" : type === "assertElement" ? "Verify" : "Click";
    const step = { ...newStep(type), objectId: object.id, label: `${verb} ${object.name}` };
    patchCaseLocal(selectedSuite.id, selectedCase.id, { steps: [...selectedCase.steps, step] });
    setSelectedStepId(step.id);
  };

  const duplicateStep = (stepId: string) => {
    if (!selectedSuite || !selectedCase) return;
    const index = selectedCase.steps.findIndex((step) => step.id === stepId);
    if (index === -1) return;
    const copy = { ...selectedCase.steps[index], id: crypto.randomUUID() };
    const next = [...selectedCase.steps];
    next.splice(index + 1, 0, copy);
    patchCaseLocal(selectedSuite.id, selectedCase.id, { steps: next });
    setSelectedStepId(copy.id);
  };

  const reorderSteps = (activeId: string, overId: string) => {
    if (!selectedSuite || !selectedCase) return;
    const oldIndex = selectedCase.steps.findIndex((step) => step.id === activeId);
    const newIndex = selectedCase.steps.findIndex((step) => step.id === overId);
    if (oldIndex === -1 || newIndex === -1) return;
    patchCaseLocal(selectedSuite.id, selectedCase.id, { steps: arrayMove(selectedCase.steps, oldIndex, newIndex) });
  };

  const applyScannedElement = (element: ScannedElement, locatorType: LocatorType) => {
    if (!selectedStep) return;
    updateStep({ ...selectedStep, objectId: undefined, ...elementLocatorPatch(element, locatorType) });
    setNotice(`${locatorType.toUpperCase()} locator applied to the selected step.`);
  };

  /* ----- persistence + remote actions ----- */
  const createSuite = async (select = true) => {
    const { suite } = await api.createSuite({ name: "New test suite", description: "Group related QA automation cases." });
    setSuites((current) => [suite, ...current.filter((item) => item.id !== suite.id)]);
    if (select) {
      setSelectedSuiteId(suite.id);
      setSelectedCaseId("");
      setSelectedStepId("");
    }
    return suite;
  };

  const createCase = async (targetSuiteId?: string, steps?: AutomationStep[], name?: string) => {
    let suiteId = targetSuiteId || selectedSuite?.id;
    if (!suiteId) {
      suiteId = (await createSuite(false)).id;
    }
    const { testCase } = await api.createCase(suiteId, {
      name: name ?? "New test case",
      description: "Describe what this test case validates.",
      steps: steps ?? [newStep("goto"), newStep("closeBrowser")],
    });
    setSuites((current) =>
      current.map((suite) => (suite.id === suiteId ? { ...suite, testCases: [testCase, ...suite.testCases] } : suite)),
    );
    setSelectedSuiteId(suiteId);
    setSelectedCaseId(testCase.id);
    setSelectedStepId(testCase.steps[0]?.id ?? "");
    return testCase;
  };

  const saveSuite = async (suiteId?: string) => {
    const target = suiteId ? suites.find((s) => s.id === suiteId) : selectedSuite;
    if (!target) return;
    setSaving(true);
    try {
      const { suite } = await api.updateSuite(target.id, target);
      replaceSuite(suite);
      setNotice("Saved.");
    } catch (error) {
      setLogs([errorLog(error instanceof Error ? error.message : "Could not save.")]);
    } finally {
      setSaving(false);
    }
  };

  const deleteSuite = async (id: string) => {
    if (!(await confirm("Delete this test suite and all its test cases? This cannot be undone."))) return;
    await api.deleteSuite(id);
    setSuites((current) => current.filter((suite) => suite.id !== id));
  };

  const deleteCase = async (suiteId: string, caseId: string) => {
    if (!(await confirm("Delete this test case and its steps?"))) return;
    await api.deleteCase(suiteId, caseId);
    setSuites((current) =>
      current.map((suite) =>
        suite.id === suiteId ? { ...suite, testCases: suite.testCases.filter((tc) => tc.id !== caseId) } : suite,
      ),
    );
  };

  const duplicateSuite = async (id: string) => {
    const { suite } = await api.duplicateSuite(id);
    setSuites((current) => [suite, ...current]);
  };

  const duplicateCase = async (suiteId: string, caseId: string) => {
    const { testCase } = await api.duplicateCase(suiteId, caseId);
    setSuites((current) =>
      current.map((suite) => (suite.id === suiteId ? { ...suite, testCases: [testCase, ...suite.testCases] } : suite)),
    );
  };

  // Update suite metadata (name/description/locked) and persist immediately.
  const commitSuiteMeta = async (suiteId: string, patch: Partial<TestSuite>) => {
    let merged: TestSuite | undefined;
    setSuites((current) =>
      current.map((suite) => {
        if (suite.id !== suiteId) return suite;
        merged = { ...suite, ...patch, id: suiteId, updatedAt: new Date().toISOString() };
        return merged;
      }),
    );
    if (!merged) return;
    try {
      const { suite } = await api.updateSuite(suiteId, merged);
      replaceSuite(suite);
    } catch (error) {
      setLogs([errorLog(error instanceof Error ? error.message : "Could not save suite.")]);
    }
  };

  const toggleSuiteLock = (suiteId: string, locked: boolean) => commitSuiteMeta(suiteId, { locked });

  // Rename a case and persist immediately.
  const commitCaseMeta = async (suiteId: string, caseId: string, patch: Partial<TestCase>) => {
    let merged: TestSuite | undefined;
    setSuites((current) =>
      current.map((suite) => {
        if (suite.id !== suiteId) return suite;
        merged = {
          ...suite,
          updatedAt: new Date().toISOString(),
          testCases: suite.testCases.map((tc) =>
            tc.id === caseId ? { ...tc, ...patch, id: caseId, suiteId, updatedAt: new Date().toISOString() } : tc,
          ),
        };
        return merged;
      }),
    );
    if (!merged) return;
    try {
      const { suite } = await api.updateSuite(suiteId, merged);
      replaceSuite(suite);
    } catch (error) {
      setLogs([errorLog(error instanceof Error ? error.message : "Could not save suite.")]);
    }
  };

  const refreshReports = useCallback(async () => {
    const { reports: next } = await api.listReports();
    setReports(next ?? []);
  }, []);

  const runCase = async (suiteId: string, caseId: string) => {
    setSelectedSuiteId(suiteId);
    setSelectedCaseId(caseId);
    setRunningId(caseId);
    setLogs([{ level: "info", message: "Queued Playwright runner...", timestamp: new Date().toISOString() }]);
    try {
      const { result } = await api.runCase(suiteId, caseId);
      setLogs(result.logs);
      patchCaseLocal(suiteId, caseId, { lastRun: result });
      void refreshReports();
    } catch (error) {
      setLogs([errorLog(error instanceof Error ? error.message : "Runner failed.")]);
    } finally {
      setRunningId("");
    }
  };

  const runSuite = async (suiteId: string) => {
    setRunningId(`suite:${suiteId}`);
    setLogs([{ level: "info", message: "Running every test case in the suite...", timestamp: new Date().toISOString() }]);
    try {
      const { records } = await api.runSuite(suiteId);
      const passed = records.filter((r) => r.status === "passed").length;
      setLogs([
        {
          level: passed === records.length ? "success" : "error",
          message: `Suite finished: ${passed}/${records.length} test case(s) passed.`,
          timestamp: new Date().toISOString(),
        },
      ]);
      await loadAll();
    } catch (error) {
      setLogs([errorLog(error instanceof Error ? error.message : "Suite run failed.")]);
    } finally {
      setRunningId("");
    }
  };

  const saveObject = async (input: Partial<WebObject>) => {
    const { object } = await api.createObject(input);
    setObjects((current) => [object, ...current]);
    return object;
  };

  const renameObject = async (id: string, name: string, page?: string) => {
    const { object } = await api.updateObject(id, { name, ...(page ? { page } : {}) });
    setObjects((current) => current.map((item) => (item.id === id ? object : item)));
  };

  const removeObject = async (id: string) => {
    if (!(await confirm("Delete this saved object?"))) return;
    await api.deleteObject(id);
    setObjects((current) => current.filter((item) => item.id !== id));
  };

  const saveSettings = async (input: Partial<AppSettings>) => {
    const { settings: next } = await api.saveSettings(input);
    setSettings(next);
    setNotice("Settings saved.");
  };

  const clearReports = async () => {
    if (!(await confirm("Clear all execution reports?"))) return;
    await api.clearReports();
    setReports([]);
  };

  // Import a suite from a parsed JSON object, regenerating all ids.
  const importSuite = async (data: unknown) => {
    const parsed = (data ?? {}) as Partial<TestSuite>;
    const cases = Array.isArray(parsed.testCases) ? parsed.testCases : [];
    const { suite } = await api.createSuite({
      name: (parsed.name || "Imported suite").trim(),
      description: parsed.description,
      testCases: cases.map((tc) => ({
        id: crypto.randomUUID(),
        name: tc?.name ?? "Imported case",
        description: tc?.description,
        createdAt: tc?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        steps: Array.isArray(tc?.steps) ? tc.steps.map((s) => ({ ...s, id: crypto.randomUUID() })) : [],
      })),
    });
    setSuites((current) => [suite, ...current.filter((s) => s.id !== suite.id)]);
    setSelectedSuiteId(suite.id);
    setNotice(`Imported "${suite.name}".`);
    return suite;
  };

  return {
    // state
    suites,
    objects,
    reports,
    settings,
    allCases,
    loading,
    saving,
    runningId,
    logs,
    notice,
    setNotice,
    confirmState,
    closeConfirm,
    // selection
    selectedSuite,
    selectedCase,
    selectedStep,
    selectedSuiteId: selectedSuite?.id ?? "",
    selectedCaseId: selectedCase?.id ?? "",
    selectedStepId: selectedStep?.id ?? "",
    setSelectedSuiteId,
    setSelectedCaseId,
    setSelectedStepId,
    // mutations
    patchSuiteLocal,
    patchCaseLocal,
    updateStep,
    addStep,
    addStepFromObject,
    deleteStep,
    duplicateStep,
    reorderSteps,
    applyScannedElement,
    // remote
    loadAll,
    createSuite,
    createCase,
    saveSuite,
    deleteSuite,
    deleteCase,
    duplicateSuite,
    duplicateCase,
    importSuite,
    commitSuiteMeta,
    toggleSuiteLock,
    commitCaseMeta,
    runCase,
    runSuite,
    refreshReports,
    clearReports,
    saveObject,
    renameObject,
    removeObject,
    saveSettings,
  };
}

export type Store = ReturnType<typeof useAutomationStore>;
