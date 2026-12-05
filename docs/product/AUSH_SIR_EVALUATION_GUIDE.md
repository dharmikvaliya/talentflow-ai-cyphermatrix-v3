# TalentFlow AI V3 — Evaluator Manual (For Aush Sir)

**Repository:** [https://github.com/dharmikvaliya/talentflow-ai-cyphermatrix-v3](https://github.com/dharmikvaliya/talentflow-ai-cyphermatrix-v3)  
**Complete Technical Report:** [V3_IMPLEMENTATION_REPORT.md](V3_IMPLEMENTATION_REPORT.md)  
**Database Namespace:** `talentflow_cyphermatrix_v3` (MongoDB Atlas, isolated from V2)

---

## 1. Access & Evaluator Credentials

### Sign-In Credentials (Organization: `org_default`)
- **Admin Email:** `admin@talentflow.ai` (or your bootstrapped Admin email)
- **Admin Password:** `<ADMIN_PASSWORD>` *(shared privately with the evaluator — never commit real passwords to git)*
- **Admin Bootstrap Secret (for initializing a brand-new organization's first Admin):** `<ADMIN_BOOTSTRAP_SECRET>` *(matches `ADMIN_BOOTSTRAP_SECRET` in the server environment)*

### Local URLs
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api/health`

### Production Deployment (Render + Vercel)
- **Backend (Render):** `https://talentflow-ai-cyphermatrix-v3.onrender.com`
- **Required Render Environment Variables:**
  - `JWT_SECRET=<JWT_SECRET>`
  - `ADMIN_BOOTSTRAP_SECRET=<ADMIN_BOOTSTRAP_SECRET>`
  - `MONGODB_DB_NAME=talentflow_cyphermatrix_v3`
  - `REQUIRE_AUTH=true`

---

## 2. Step-by-Step Evaluation Walkthrough

### A. Admin Login & Team Registration Approval
1. Open `/auth` and sign in on the **Sign In** tab using `admin@talentflow.ai` and `<ADMIN_PASSWORD>`.
2. In a separate tab/incognito window, open `/auth` → **Register** (`Request team account`) and register a new **Recruiter**, **HR / Hiring Manager**, or **Employee / Reviewer** under `org_default`.
3. Try signing in immediately with that new user — login is **blocked** (`403 ACCOUNT_PENDING_APPROVAL`) until Admin approves them.
4. In the Admin Dashboard (**Admin → Users**), locate the **Pending Registration Approvals** card and click **Approve** (or **Reject**).
5. Once approved, the new Recruiter / HR / Reviewer can sign in normally.

### B. Scoring Hardening (`v3.1`)
- **Missing Requirements / Empty Evidence:** Returns `insufficient_evidence` (`totalScore: null`) instead of inflating scores; distinguishes absent preferred requirements (`not_applicable`) from extraction failures.
- **Work Experience & Internships:** Merges overlapping dated roles and evaluates internships separately so an older internship never erases years of full-time work history.
- **Projects:** Awards project points only for relevant work supported by descriptions/evidence.

### C. Resume Versioning & 3-Revision Isolation
1. Upload three revisions for the same candidate under **Upload Resume** (selecting the existing candidate and adding a new revision).
2. Reopen any revision or retry Revision 1 — each run preserves its own `jobId`, `resumeVersionId`, and `parsedProfile` with no cross-revision leakage or duplicates.

### D. Prompt-Injection Security Hold (`BLOCKED`)
1. Upload or run an adversarial prompt-injection resume (e.g., Victor Vance).
2. The pipeline isolates untrusted text with nonced XML boundaries, flags the run as `BLOCKED`, and enforces a backend review hold (`409 REVIEW_REQUIRED`) preventing normal shortlisting until an authorized reviewer clears the hold with recorded findings (`/runs/:id/security-review`), while keeping the capability score separate from the security decision.

### E. Parallel DAG & GitHub Evidence Verification
- **Parallel Execution:** `Skills Analysis` and `Resume Integrity` execute concurrently (`Promise.allSettled`) with independent branch failure reporting and PII-masked `draftQuestions`.
- **GitHub Verification:** Supply a public GitHub repository URL during upload to inspect verified claims against `README.md` and `package.json` (showing file, line, passage, `blobSha`, and timestamp). Missing or private repositories show `unverified` without reducing the candidate's score.

---

## 3. Summary of Improvements Over V2

| Area | V2 Baseline | V3 Upgrade |
| :--- | :--- | :--- |
| **Execution** | Sequential 7-stage pipeline | Parallel DAG (`Skills Analysis` + `Resume Integrity`) + masked `draftQuestions` |
| **Database** | Shared collections | Strictly isolated `talentflow_cyphermatrix_v3` database |
| **Scoring** | Counted entries / internship penalty | `v3.1` date-merged experience, separate internships, evidence-gated projects, `insufficient_evidence` hold |
| **Resume History** | Flat single-snapshot overwrite | Immutable `ResumeVersion` per upload with isolated `jobId` & `parsedProfile` |
| **GitHub Check** | None | Public `README.md` & `package.json` claim grounding (`unverified` if missing/private) |
| **Security & RBAC** | Basic boundary checks | 4-role RBAC, org/job scoping, `BLOCKED` backend hold, Admin approval for new registrations |
| **UI & Trial** | Dark dev console | Light-first SaaS UI, `/` landing, `/demo` trial sandbox, Admin console |
