# TalentFlow AI — UI/UX Redesign Audit & Implementation Plan

## 1. Phase 1 Audit: Findings in Existing V3 Implementation

| Area | Current Issue | Required Remediation |
| :--- | :--- | :--- |
| **Visual Theme** | `LandingPage.jsx`, `PipelineView.jsx`, `ComparePage.jsx`, and `FinalReportTab.jsx` use dark `#0f172a` / `#1e293b` panels and heavy gradients, clashing with `index.css` light tokens (`#f8fafc` / `#ffffff`). | Enforce a unified **light-first minimalist SaaS design system** (`#F8FAFC` canvas, `#FFFFFF` cards, `#E7EAF0` borders, `#7565D9` primary indigo, `#F3F0FF` soft lavender). |
| **Obsolete V2/V3 Comparisons** | `LandingPage.jsx` has a V2 vs V3 comparison table; `Navbar.jsx` has a `V3` badge; `ComparePage.jsx` focuses on `v1 vs v2` resume version diffing; `UploadPage.jsx` says "V3 Parallel DAG". | Remove all V2 vs V3 comparison marketing, old-version diff UI, and V3 promotional headers. Brand consistently as **TalentFlow AI**. Keep **Candidate A vs Candidate B** comparison as a clean recruiter tool. |
| **Public Landing Page** | Dark hero, missing required header links (`Features`, `How It Works`, `Security`, `Sign In`, `Get Started`), missing product dashboard preview frame. | Redesign `LandingPage.jsx` inspired by Reference Image 1: soft lavender-to-white hero, `"Make candidate evaluation clearer, faster and evidence-based."`, real dashboard preview frame, and grounded feature sections. |
| **Trial Experience** | Redirects to `/runs/:id` inside the main app shell without clear separation from the authenticated workspace. | Keep `/demo` (or guided trial modal/view) distinct from authenticated workspace, using synthetic sample data, single backend-configured provider/model, and server-side rate limits. |
| **Workspace Shell & RBAC** | Top-navbar-only layout; no authentication, no left sidebar, no Jobs/Candidates pipeline, no Admin panel, no backend role enforcement. | Implement full **RBAC** (`ADMIN`, `RECRUITER`, `HIRING_MANAGER`, `REVIEWER`) with JWT/session auth, backend authorization middleware, organization isolation, `Job`, `User`, `Feedback`, and `AuditLog` models, and a responsive left-sidebar workspace. |
| **Resume Submission** | Single long form in `UploadPage.jsx`. | Refactor into a clean **3-Step Wizard** (Reference Image 2): Step 1: Submit Resume (PDF only, 5 MB max), Step 2: Job Description (paste or select saved Job), Step 3: Analysis (summary + launch). |
| **Analysis & Skills Gap** | `SkillsTab.jsx` is a basic list; `RunPage.jsx` lacks dedicated `Experience`, `Education`, and structured `Recruiter Feedback` tabs. | Add structured 9-tab/section analysis (`Overview`, `Skills`, `Experience`, `Education`, `Resume Integrity`, `Interview Questions`, `Recruiter Feedback`, `Execution Details`, `Final Report`), Skills Gap summary cards, SVG Radar chart strictly backed by measured rubric/match ratios, and structured Scorecard feedback (Reference Image 3 & 4). |
| **Pipeline Visualization** | Dark card with dashed box. | Clean light-first horizontal/grouped DAG flow (`Preprocessing` -> `Resume Parser` -> Parallel `[Skills Analysis | Resume Integrity]` -> `Validation & Merge` -> `Deterministic Scoring` -> `Interview Questions` -> `Hiring Recommendation` -> `Final Report`) using real backend stage states. |

---

## 2. Design System Tokens (`client/src/index.css`)

```css
:root {
  --bg-page: #F8FAFC;
  --bg-card: #FFFFFF;
  --bg-subtle: #F1F5F9;
  --text-main: #172033;
  --text-muted: #64748B;
  --border: #E7EAF0;
  --border-focus: #7565D9;
  --primary: #7565D9;
  --primary-hover: #6755CB;
  --primary-light: #F3F0FF;
  --success: #16865C;
  --success-bg: #ECFDF5;
  --warning: #C58A26;
  --warning-bg: #FFFBEB;
  --danger: #D45B5B;
  --danger-bg: #FEF2F2;
  --info: #0284C7;
  --info-bg: #F0F9FF;
}
```

---

## 3. Role & Permission Matrix

| Capability / Resource | `ADMIN` | `RECRUITER` | `HIRING_MANAGER` | `REVIEWER` |
| :--- | :---: | :---: | :---: | :---: |
| View & Manage Assigned Jobs | All Org Jobs | Assigned Jobs | Assigned Jobs (Read) | Assigned Jobs (Read) |
| Create / Edit Jobs | Yes | Yes | No | No |
| Upload & Analyse Resumes | Yes | Yes | No | No |
| View Candidates & Evidence | All Org | Assigned Jobs | Assigned Jobs | Assigned Jobs |
| Shortlist / Reject / Stage Move | Yes | Yes | Yes | No |
| Submit Structured Feedback / Scorecard | Yes | Yes | Yes | Yes |
| Export Reports (MD / JSON / Print) | Yes | Yes | Yes | No |
| User Management & Role Assignment | Yes | No | No | No |
| LLM Provider & Trial Settings | Yes | No | No | No |
| Audit Logs & System Monitoring | Yes | No | No | No |

---

## 4. Phased Implementation Plan

1. **Phase 1 (Complete)**: Audit & Design Plan.
2. **Phase 2**: Backend RBAC, Models (`User`, `Job`, `Feedback`, `AuditLog`), Auth & Permission Middleware, and Light-First Design System + Reusable UI Components (`client/src/components/ui/`).
3. **Phase 3**: Public Landing Page (`LandingPage.jsx`), Sign In / Register (`AuthPage.jsx`), and Guided Trial Experience (`DemoPage.jsx`).
4. **Phase 4**: Authenticated Workspace Layout (`WorkspaceLayout.jsx` with Sidebar), Overview, Jobs, Candidates Pipeline, and 3-Step Resume Analysis Wizard (`UploadPage.jsx`).
5. **Phase 5**: Redesigned Candidate Analysis, Skills Gap UI (with grounded Radar chart & progress bars), Structured Scorecard & Feedback (`RunPage.jsx`, `EvaluationTab.jsx`, `SkillsTab.jsx`, `FeedbackTab.jsx`, `FinalReportTab.jsx`).
6. **Phase 6**: Admin Views (`UserManagement`, `ProvidersSettings`, `TrialSettings`, `AuditLogs`, `SystemMonitoring`) wired to backend RBAC endpoints.
7. **Phase 7**: Refined Light-First Parallel Pipeline Visualisation (`PipelineView.jsx`) and expandable Execution Details.
8. **Phase 8**: Backend RBAC security tests, existing regression tests, responsive/accessibility checks, and production build verification.
