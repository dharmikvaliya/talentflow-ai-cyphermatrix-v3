# TalentFlow AI V3 — Detailed UI/UX, Color System & Page Walkthrough Report

## 1. How to Access & View the Project

With the development servers running (`npm run dev`), open your browser to:

- **Primary URL**: `http://localhost:5173/` (Vite + React 18 frontend)
- **Backend REST API**: `http://localhost:5000/api/health`

### Navigation Map (All Routes)

| Route | Page Component | Purpose |
| :--- | :--- | :--- |
| `/` | `LandingPage.jsx` | Public recruiter landing page, 4-step workflow guide, V2 vs V3 comparison table, and interactive Trial Sandbox. |
| `/app` | `UploadPage.jsx` | Recruiter Workspace: PDF resume upload (with version badge), Job Description input, and AI provider/model selector. |
| `/runs/:id` | `RunPage.jsx` | Live Parallel DAG Pipeline Tracker + 8-tab deep evaluation dashboard. |
| `/compare` | `ComparePage.jsx` | Evaluation Comparison Lab: Version Diff (`v1` vs `v2`) and Head-to-Head Candidate Comparison. |
| `/history` | `HistoryPage.jsx` | Historical list of past evaluation runs with status and quick links. |
| `/how-it-works` | `HowItWorks.jsx` | Detailed technical architecture and scoring methodology guide. |

---

## 2. Color System & Design Tokens

TalentFlow AI V3 uses a **dual-surface design system** defined across `client/src/index.css` and V3 dark-slate surface components:

### A. Core CSS Variables (`client/src/index.css`)

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--primary` | `#4f46e5` (Indigo 600) | Primary buttons, active navigation links, tab underlines, brand accents |
| `--primary-hover` | `#4338ca` (Indigo 700) | Hover states on primary actions |
| `--primary-light` | `#eef2ff` (Indigo 50) | Dropzone active fill, subtle highlight containers |
| `--bg-page` | `#f8fafc` (Slate 50) | Global light page canvas |
| `--bg-card` | `#ffffff` (White) | Workspace cards, navbar surface, printable final report |
| `--text-main` | `#0f172a` (Slate 900) | Primary headings and body text on light surfaces |
| `--text-muted` | `#64748b` (Slate 500) | Secondary labels, timestamps, helper text |
| `--border` | `#e2e8f0` (Slate 200) | Card borders, table dividers, input outlines |
| `--border-focus` | `#818cf8` (Indigo 400) | Focus rings and V3 dark-surface accents |

### B. Semantic Status & Badge Colors

| State / Meaning | Accent Color | Background Fill | Text Color |
| :--- | :--- | :--- | :--- |
| **Success / Hire / Verified** | `#10b981` (Emerald 500) | `#ecfdf5` / `#dcfce7` | `#15803d` / `#166534` |
| **Warning / Maybe / Skipped / Mock** | `#f59e0b` (Amber 500) | `#fffbeb` / `#fef3c7` | `#92400e` / `#b45309` |
| **Danger / No Hire / Failed / Injection** | `#ef4444` (Red 500) | `#fef2f2` / `#fee2e2` | `#b91c1c` / `#991b1b` |
| **Info / Running / Branch A** | `#0ea5e9` / `#38bdf8` (Sky) | `#f0f9ff` / `#e0f2fe` | `#0284c7` / `#0369a1` |
| **Pending / Neutral** | `#cbd5e1` (Slate 300) | `#f1f5f9` | `#64748b` |

### C. V3 Dark-Slate Components (`LandingPage`, `ComparePage`, `PipelineView`, `FinalReportTab` Action Bar)

- **Deep Slate Canvas**: `#0f172a` (Slate 900)
- **Elevated Card Surface**: `#1e293b` (Slate 800)
- **Dark Border**: `#334155` (Slate 700) & `#1e293b`
- **Dark-Surface Text**: `#f8fafc` (Primary), `#cbd5e1` (Secondary), `#94a3b8` (Muted)
- **Hero & Brand Gradients**:
  - Hero Headline Accent: `linear-gradient(135deg, #6366f1 0%, #38bdf8 50%, #10b981 100%)`
  - Primary CTA / Brand Icon: `linear-gradient(135deg, #4f46e5, #6366f1)` and `linear-gradient(135deg, #4f46e5, #06b6d4)`
  - Trial Sandbox CTA: `linear-gradient(135deg, #10b981 0%, #059669 100%)`

---

## 3. Typography & Layout Geometry

- **Primary Font**: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (weights 300–700 loaded via Google Fonts in `client/index.html`)
- **Monospace Font (Code / JSON / Raw Logs)**: `'JetBrains Mono', monospace`
- **Border Radii**: `--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 14px`, pill badges `9999px`
- **Container Widths**:
  - `.main-content` & `.navbar-inner`: `max-width: 1200px`
  - `LandingPage`: `max-width: 1280px`
  - `RunPage`: `max-width: 1160px`
  - `ComparePage`: `max-width: 1100px`
  - `UploadPage`: `max-width: 900px`

---

## 4. Page-by-Page Visual Walkthrough

### 1. Top Navigation Bar (`Navbar.jsx`)
- Sticky white top bar (`#ffffff`, `border-bottom: 1px solid #e2e8f0`) with a gradient `Bot` icon and **`TalentFlow AI [V3]`** badge.
- Navigation links: **Home** (`/`), **Workspace** (`/app`), **Compare Lab** (`/compare`), **Past Runs** (`/history`), **Architecture** (`/how-it-works`).
- **Interactive Provider Status Pill**: Displays `MOCK DATA (OFFLINE)` (amber `#fef3c7`) or `LIVE (OPENAI - gpt-4.1-mini)` (emerald `#ecfdf5`) with a dark dropdown (`#181b22`) to switch providers on the fly.

### 2. Public Landing Page (`/`)
1. **Hero Section**: Indigo pill badge (`TalentFlow AI V3.0 Enterprise — Parallel DAG Edition`), gradient headline, two primary actions (`Try Live Sandbox Demo` and `Launch Recruiter Workspace`), and 4 capability badges.
2. **How It Works (4-Step Grid)**: Numbered cards (`1` Upload, `2` Analyse, `3` Review, `4` Report) on `#0f172a` dark slate cards.
3. **Interactive Trial Sandbox (`#trial-sandbox`)**:
   - Left column: 3 preloaded sample candidates with color-coded category pills (Emerald for `Verified High Match`, Amber for `Integrity Anomaly`, Red for `Security Threat`).
   - Right column: 2 preloaded Job Requisitions.
   - Emerald `Run Trial Pipeline Now` button that launches a real sandboxed DAG run and redirects to `/runs/:id`.
4. **V2 vs V3 Comparison Table & CTA Footer**.

### 3. Recruiter Workspace (`/app`)
- Drag-and-drop PDF dropzone (`#fafafa`, dashed `#e2e8f0` border, turns `#eef2ff` on hover/drag) with 5 MB validation and `Version X` badge after extraction.
- Job Description textarea with a `Load Sample JD` helper and LLM Provider selector.

### 4. Live DAG Run Dashboard (`/runs/:id`)
- **Top Pipeline View (`PipelineView.jsx`)**:
  - Dark-slate DAG card (`#0f172a`) showing:
    - **Stage 1**: Root Ingestion (`Resume Parser Agent`)
    - **Concurrent Analysis Phase** (dashed indigo container `#6366f1`): **Stage 2A: Skills Matcher** (`Parallel Branch A (LLM)`) side-by-side with **Stage 2B: Integrity Engine** (`Parallel Branch B (Code)`)
    - **Downstream Grid**: Stage 3 (`Scoring Barrier`), Stage 4 (`Interview Probes`), Stage 5 (`Strategy Agent`), Stage 6 (`Report Assembler`)
- **8 Detailed Analysis Tabs**:
  1. `Candidate Info` — Structured education, experience, projects, links
  2. `Skills` — Matched, partial, and missing JD requirements
  3. `Resume Integrity` — Risk level, repetition/stuffing metrics, prompt injection indicator count
  4. `Evaluation` — 5-dimension 100-point rubric breakdown
  5. `Questions` — Technical, project-based, behavioral, and integrity-probing questions
  6. `Recommendation` — `Hire` / `Maybe` / `No` badge, confidence level, risks, next steps
  7. `Agent Trace` — Stage-by-stage timing, provider/model used, and retry status
  8. `Final Report` — Action bar (**Markdown `.md`**, **JSON Audit `.json`**, **Print / Save PDF**), **Recruiter Human Review & Decision Override** (`Approve`, `Reject`, `Escalate` + notes), and a clean white printable dossier.

### 5. Evaluation Comparison Lab (`/compare`)
- Toggle between **Version Diff (`v1` vs `v2`)** (shows score delta, `+` emerald newly acquired skills, `-` red dropped skills) and **Candidate Comparison** (side-by-side Candidate A in sky `#38bdf8` vs Candidate B in purple `#a855f7`).
