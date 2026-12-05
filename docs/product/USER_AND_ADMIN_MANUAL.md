# TalentFlow AI V3 — Short User, Admin & Employee Manual

## 1. Quick Access URLs

- **Landing Page**: `/` — Product overview, How It Works, and Security summary.
- **Interactive Demo (No Login)**: `/demo` — Test preloaded sample candidates (`Sarah Connor`, `Alex Mercer`, `Victor Vance`) against sample job descriptions.
- **Sign In / Register**: `/auth` — Team login, employee sign-up, and first-time Admin setup.
- **Recruiter Workspace**: `/app` — Left-sidebar workspace (requires sign-in).

---

## 2. Admin Setup (First-Time & Extra Configuration)

### A. Create the First Admin Account (UI)
Public registration intentionally blocks `ADMIN` self-selection. To bootstrap your first Admin:
1. Open `/auth` (click **Sign In** on the landing page).
2. At the bottom of the card, click **"First-time Organization Admin Setup"**.
3. Enter **Full Name**, **Work Email**, **Password** (min 6 chars), and **Organization ID** (default: `org_default`).
4. Enter **Bootstrap Secret** if `ADMIN_BOOTSTRAP_SECRET` is set on the server (leave blank otherwise).
5. Click **"Create First Admin"**.
   - *Note*: Once an Admin exists for an `organizationId`, bootstrap locks automatically (`403 ADMIN_ALREADY_BOOTSTRAPPED`).

### B. Admin-Only Controls (`/app/admin/*`)
When signed in as `ADMIN`, the **Administration** menu appears in the left sidebar:
1. **User Management (`/app/admin/users`)**: Create new employee accounts (`ADMIN`, `RECRUITER`, `HIRING_MANAGER`, `REVIEWER`), change roles, or activate/deactivate users.
2. **Roles & Permissions (`/app/admin/roles`)**: View the active permission matrix for all 4 roles.
3. **LLM Providers (`/app/admin/providers`)**: Switch the active backend AI provider (`OpenAI`, `Groq`, `OpenRouter`, `NVIDIA NIM`, `Ollama`, `Mock`).
4. **Trial Settings (`/app/admin/trial`)**: Configure the `/demo` provider and daily per-IP trial run limit (`TRIAL_MAX_RUNS_PER_IP`).
5. **System Monitoring (`/app/admin/monitoring`)**: Check MongoDB connection (`talentflow_cyphermatrix_v3`), active model, and run counts.
6. **Audit Logs (`/app/admin/audit-logs`)**: Inspect timestamped security and workflow actions (logins, user updates, job creation, feedback).

### C. Extra Admin Environment Variables (Render / `.env`)
- `MONGODB_DB_NAME=talentflow_cyphermatrix_v3` — Isolates V3 data from V2.
- `REQUIRE_AUTH=true` — Enforces JWT authentication on all protected routes.
- `JWT_SECRET=<strong-random-secret>` — Signs login session tokens.
- `ADMIN_BOOTSTRAP_SECRET=<optional-secret>` — Extra protection for first-time Admin setup.
- `CLIENT_ORIGIN=https://<your-vercel-domain>` — Allows frontend CORS requests.
- `TRIAL_MAX_RUNS_PER_IP=5` — Daily sandbox quota per IP.

---

## 3. Employee Setup & Role Guide

### A. How Employees Get Accounts
- **Option 1 (Recommended)**: Admin creates the account in **Administration → User Management** and shares the email + temporary password.
- **Option 2 (Self-Registration)**: Employee opens `/auth`, clicks **Register**, selects their role (`Recruiter`, `Hiring Manager`, or `Reviewer`), enters matching **Organization ID** (`org_default`), and signs in.

### B. Employee Role Permissions

| Role | What They Can Do | What Is Restricted |
| :--- | :--- | :--- |
| **RECRUITER** | View/create/edit Jobs, upload & analyse PDF resumes, shortlist/reject candidates, submit feedback, compare candidates, export reports (MD/JSON/PDF). | No Admin menu, cannot manage users or change LLM providers. |
| **HIRING_MANAGER** | View assigned Jobs & Candidates, inspect evidence/scores, shortlist/reject, submit feedback, export reports. | Cannot create/edit Jobs, upload resumes, or access Admin settings. |
| **REVIEWER** | View assigned Candidates & evidence, submit structured scorecards & written feedback. | Cannot create Jobs, upload resumes, shortlist/reject, export reports, or access Admin settings. |

---

## 4. Daily Recruiter Workflow (3-Step Wizard)

1. **Create / Select a Job** (`/app/jobs`): Add a job requisition with title, department, location, and requirements.
2. **Analyse a Resume** (`/app`):
   - **Step 1 — Submit Resume**: Upload a `.pdf` resume (max `5 MB`).
   - **Step 2 — Job Description**: Pick a saved job or paste a job description (min 20 chars).
   - **Step 3 — Analysis**: Review summary and click **Start Analysis**.
3. **Review Results** (`/runs/:id`):
   - Check **Security Status** banner (`CLEAN`, `SUSPICIOUS`, `HIGH_RISK`, `BLOCKED`) and **Resume Integrity**.
   - Inspect **Overview**, **Skills** (summary cards, measured Radar chart, verbatim resume quotes), **Experience**, **Education**, and **Interview Questions**.
   - Submit **Recruiter Feedback** (1–5 stars, decision, comments) and export **Final Report** (Markdown, JSON, or Print/PDF).
