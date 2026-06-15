# AutoPilot QA

AutoPilot QA is a low-code / no-code **web test automation** tool inspired by Tricentis Tosca, built on Next.js + Playwright. Scan a page for stable locators, save them to an object repository, build test suites / cases / steps visually (or by recording), run them with a real browser, and get screenshots, logs, and a PDF report per run.

## Features

- **7 sections**: Dashboard, Object Scanner, Object Repository, Test Builder, Execution, Reports, Settings.
- **Web Object Scanner** — pick an element or scan a whole page. Captures tag, text, id, name, class, ARIA, role, title, href/src, data-attrs, coordinates, size, visibility, enabled state, CSS, relative + full XPath, and a ranked **best locator with a confidence score** (priority: data-testid → id → name → aria-label → placeholder → role → text → css → relative-xpath → xpath).
- **Object Repository** — save scanned elements as named objects (name, page, best locator + alternates), reuse them in steps.
- **Visual Test Builder** — Suite → Case → Step tree with collapse/expand, per-suite CRUD, lock, clone, and drag-and-drop step ordering. Step library: open/navigate, click, type, select, hover, scroll, upload, press key, verify text/element/URL/title/input value, browser window, close. Each step has wait-before, timeout, retries, and on-failure behavior.
- **Recorder** — open a browser, interact, close it; actions become steps.
- **Environments & Variables** — Postman-style environment groups holding `{{KEY}}` variables, usable in steps and the scanner URL.
- **Execution** — run a suite, a case, or up to a chosen step. Per-step pass/fail/skip, duration, error, screenshots.
- **Reports** — run history with pass/fail counts, CSV export, and a per-run **PDF report** (chart + step-by-step results + embedded screenshots), stored per run id under `public/runs/<runId>/`.
- **Data persistence** — JSON files under `data/` via `/api/*` routes (swappable for a database later).
- **Import / export** — export a suite to JSON, import it back.

## Run locally

### Prerequisite: Node.js
Install **Node.js (LTS or newer)** once per machine — it includes `npm`.
- Download from https://nodejs.org, **or**
- On a corporate/work laptop, install it from your **company software portal** (e.g. "Node.js Foundation – Node.js 24.x").

Verify in a terminal: `node -v` and `npm -v` should both print a version.

### One-click (Windows)
With Node.js installed, double-click **`start-app.bat`**. First run installs dependencies + the Chromium engine, builds, serves, and opens your browser at http://127.0.0.1:3000. Use **`start-dev.bat`** while editing code (auto-reload).

### Manual
```bash
npm install
npx playwright install chromium
npm run dev      # or: npm run build && npm start
```
Open http://127.0.0.1:3000.

## Useful commands
```bash
npm run typecheck
npm run build
```

## Moving to another machine
- Code lives in git. `node_modules` is **not** committed — run `npm install` (and `npx playwright install chromium`) on the new machine.
- Your saved work (suites, objects, reports, settings) lives in the **`data/`** folder, which is **not** committed (it can contain environment-variable secrets). Copy `data/` manually if you want to bring your tests across.

## Project shape
- `src/components/` — UI: app shell, store hook, shared helpers, panels, and the 7 views under `views/`.
- `src/lib/` — `runner.ts` (Playwright execution), `scanner.ts` + `browser-inspect.ts` (element inspection), `recorder.ts`, `exporter.ts` (Playwright code export), `pdf-report.ts`, `storage.ts`, `report.ts`, `types.ts`, `api.ts`.
- `src/app/api/*` — REST routes for suites, cases, objects, reports, settings, scanner, recorder, run.
- `data/` — local JSON storage (created on first run).

## Safety
Use this tool only on websites you own or have explicit permission to test or automate.
