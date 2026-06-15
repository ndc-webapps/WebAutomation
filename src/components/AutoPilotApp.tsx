"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Database,
  LayoutDashboard,
  PlayCircle,
  Radar,
  Settings as SettingsIcon,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAutomationStore } from "@/components/store";
import { ExportPanel } from "@/components/panels";
import { DashboardView } from "@/components/views/DashboardView";
import { ScannerView } from "@/components/views/ScannerView";
import { RepositoryView } from "@/components/views/RepositoryView";
import { BuilderView } from "@/components/views/BuilderView";
import { ExecutionView } from "@/components/views/ExecutionView";
import { ReportsView } from "@/components/views/ReportsView";
import { SettingsView } from "@/components/views/SettingsView";

type ViewId = "dashboard" | "scanner" | "repository" | "builder" | "execution" | "reports" | "settings";

const navItems: Array<{ id: ViewId; label: string; icon: typeof Bot; title: string }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, title: "Automation Dashboard" },
  { id: "scanner", label: "Object Scanner", icon: Radar, title: "Web Object Scanner" },
  { id: "repository", label: "Object Repository", icon: Database, title: "Object Repository" },
  { id: "builder", label: "Test Builder", icon: Sparkles, title: "Visual Test Builder" },
  { id: "execution", label: "Execution", icon: PlayCircle, title: "Execution" },
  { id: "reports", label: "Reports", icon: BarChart3, title: "Execution Reports" },
  { id: "settings", label: "Settings", icon: SettingsIcon, title: "Settings" },
];

export function AutoPilotApp() {
  const store = useAutomationStore();
  const [view, setView] = useState<ViewId>("dashboard");
  const [exportCode, setExportCode] = useState("");

  const { notice, setNotice } = store;
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  async function onExport(suiteId: string, caseId: string) {
    try {
      const { code } = await api.exportCase(suiteId, caseId);
      setExportCode(code ?? "");
    } catch {
      setExportCode("// Could not export this test case.");
    }
  }

  function openBuilder(suiteId: string, caseId: string) {
    store.setSelectedSuiteId(suiteId);
    store.setSelectedCaseId(caseId);
    setView("builder");
  }

  const activeTitle = navItems.find((item) => item.id === view)?.title ?? "AutoPilot QA";

  return (
    <main className="app-root">
      <header className="app-topnav">
        <div className="brand">
          <span className="brand-mark">
            <Bot size={22} />
          </span>
          <div className="brand-copy">
            <strong>AutoPilot QA</strong>
            <small>Low-code web automation</small>
          </div>
        </div>
        <nav className="topnav-tabs">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`topnav-tab ${view === item.id ? "active" : ""}`}
                type="button"
                onClick={() => setView(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <section className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">AutoPilot QA</span>
            <h1>{activeTitle}</h1>
          </div>
          <div className="permission-note">
            <AlertTriangle size={16} />
            Use only on websites you own or have permission to test.
          </div>
        </header>

        {view === "dashboard" && <DashboardView store={store} openBuilder={openBuilder} onExport={onExport} />}
        {view === "scanner" && <ScannerView store={store} />}
        {view === "repository" && <RepositoryView store={store} />}
        {view === "builder" && <BuilderView store={store} onExport={onExport} />}
        {view === "execution" && <ExecutionView store={store} />}
        {view === "reports" && <ReportsView store={store} />}
        {view === "settings" && <SettingsView store={store} />}
      </section>

      {notice && (
        <div className="toast">
          <span>{notice}</span>
          <button className="icon-button" type="button" aria-label="Dismiss" onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {store.confirmState && (
        <div className="export-modal" role="dialog" aria-modal="true">
          <div className="confirm-card">
            <strong>Please confirm</strong>
            <p>{store.confirmState.message}</p>
            <div className="confirm-actions">
              <button className="ghost-button" type="button" onClick={() => store.closeConfirm(false)}>
                Cancel
              </button>
              <button className="danger-button" type="button" onClick={() => store.closeConfirm(true)}>
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {exportCode && <ExportPanel code={exportCode} onClose={() => setExportCode("")} />}
    </main>
  );
}
