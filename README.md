# TalentFlow AI V3 — Enterprise Multi-Agent Recruitment Automation Pipeline
## Parallel DAG Architecture, Multi-Tenant Database Isolation, Adversarial Prompt-Injection Defense & Recruiter Trial Sandbox

[![Test Suite](https://img.shields.io/badge/Tests-252%2F252%20Passing%20(33%20Suites)-success?style=for-the-badge&logo=vitest)](docs/product/V3_IMPLEMENTATION_REPORT.md)
[![Architecture](https://img.shields.io/badge/Architecture-Parallel%20DAG%20Orchestrator-indigo?style=for-the-badge&logo=diagramsdotnet)](docs/architecture/DEPENDENCY_GRAPH_AND_DAG.md)
[![Database Isolation](https://img.shields.io/badge/Database-talentflow__cyphermatrix__v3-teal?style=for-the-badge&logo=mongodb)](docs/architecture/DATABASE_MODELS_AND_ISOLATION.md)
[![Security Hardened](https://img.shields.io/badge/Security-Nonced%20Boundaries%20%2B%20Veto%20Guardrail-red?style=for-the-badge&logo=shield)](docs/security/PROMPT_INJECTION_DEFENSE.md)

---

## 1. Executive Summary

TalentFlow AI V3 is an enterprise-hardened evolution of TalentFlow AI V2 (`TalentFlow-AI-CypherMatrix`). It introduces:

1. **Concurrent Directed Acyclic Graph (DAG) Orchestrator**: Replaces sequential execution after resume parsing with four concurrent branches — `skillsAnalysis`, `resumeIntegrity`, `verifyRepository` (GitHub evidence verification), and `draft` (PII-masked `draftQuestions`) — collected via `Promise.all` with per-branch error handling. In the committed 3-iteration benchmark ([EMPIRICAL_BENCHMARK_RESULTS.json](docs/testing/EMPIRICAL_BENCHMARK_RESULTS.json)), parallel execution recorded **4% lower overall pipeline median latency** (`36,135 ms` vs `37,558 ms`) and **2% lower Stage 2 analysis phase median latency** (`12,101 ms` vs `12,349 ms`) with `0%` failure rate.
2. **Strict Multi-Tenant Database Isolation**: Operates exclusively in the `talentflow_cyphermatrix_v3` namespace on MongoDB Atlas, ensuring zero write leakage into V2 collections.
3. **Decoupled Entity-Version Data Management**: Separates persistent `Candidate` identity from immutable `ResumeVersion` submissions (`jobId`, `resumeVersionId`, and `parsedProfile` stored per revision) with zero stale array leakage when reopening or retrying earlier revisions.
4. **Hardened Evidence-Driven Scoring (`v3.1`) & GitHub Verification**: Returns `insufficient_evidence` (`totalScore: null`) when required extraction is missing, separates absent preferred requirements (`not_applicable`), computes experience from merged dated roles while evaluating internships separately, gates project points on relevant evidence, and verifies candidate-supplied public GitHub `README.md` / `package.json` claims without penalizing missing or private repositories (`unverified`).
5. **Defense-in-Depth Prompt Injection Defense**: Wraps untrusted resume and job description inputs in high-entropy nonced boundaries, validates model outputs through Zod schemas, enforces deterministic veto guardrails, and places `BLOCKED` submissions under a backend review hold (`/runs/:id/security-review`) before approval.
6. **Enterprise RBAC, Registration Approval & Guided Trial**: Enforces a 4-role matrix (`ADMIN`, `RECRUITER`, `HIRING_MANAGER`, `REVIEWER`) with organization and job-assignment scoping, Admin approval for new Recruiter/HR/Reviewer registrations (`/api/admin/users/:id/approve`), a public landing page (`/`), and a `/demo` trial sandbox.

---

## 2. Architecture Comparison: V2 Sequential vs V3 Parallel DAG

```mermaid
flowchart TD
    classDef root fill:#4f46e5,stroke:#3730a3,stroke-width:2px,color:#fff;
    classDef parallel fill:#0284c7,stroke:#0369a1,stroke-width:2px,color:#fff;
    classDef barrier fill:#059669,stroke:#047857,stroke-width:2px,color:#fff;
    classDef downstream fill:#d97706,stroke:#b45309,stroke-width:2px,color:#fff;
    classDef terminal fill:#dc2626,stroke:#b91c1c,stroke-width:2px,color:#fff;

    Start([Incoming Resume PDF & Job Description]) --> S1[Stage 1: Resume Parser Agent]:::root

    subgraph ParallelPhase ["Concurrent Post-Parser Phase (Promise.all + per-branch settled wrapper)"]
        S1 --> S2A[Skills & Requirements Matcher]:::parallel
        S1 --> S2B[Resume Integrity & Injection Guard]:::parallel
        S1 --> S2C[GitHub Repository Verification]:::parallel
        S1 --> S2D[Masked Draft Questions]:::parallel
    end

    S2A --> Barrier{{Join & Validate Branch Outcomes}}:::barrier
    S2B --> Barrier
    S2C --> Barrier
    S2D --> Barrier

    Barrier --> S3[Stage 3: Deterministic Candidate Scoring Engine]:::barrier
    S3 --> S4[Stage 4: Targeted Interview Question Generator]:::downstream
    S4 --> S5[Stage 5: Strategic Hiring Recommendation Agent]:::downstream
    S5 --> S6[Stage 6: Final Audit Report Assembler]:::terminal

    S6 --> Done([Completed Workflow Run & Persisted Artifacts])
```

---

## 3. Project Directory Structure

```text
talentflow-ai-cyphermatrix-v3/
├── client/                     # Vite + React 18 Frontend
│   ├── src/
│   │   ├── components/         # PipelineView (DAG), SkillsTab, FeedbackTab, FinalReportTab, UI primitives
│   │   ├── pages/              # LandingPage, DemoPage, AuthPage, UploadPage, ComparePage, RunPage, AdminPage
│   │   └── services/           # Axios API client with auth, trial, admin & version endpoints
│   ├── index.html
│   └── vite.config.js
├── server/                     # Node.js + Express Backend
│   ├── src/
│   │   ├── agents/             # Parser, Skills, Scoring, Questions, Recommendation agents
│   │   ├── config/             # DB connection, Scoring Rubric (v3.1), Permissions, LLM Providers
│   │   ├── controllers/        # Auth, Admin, Jobs, Candidates, Runs, Trial, Feedback controllers
│   │   ├── models/             # Candidate, ResumeVersion, WorkflowRun, User, Job, Feedback, AuditLog
│   │   ├── routes/             # auth, admin, jobs, candidates, runs, trial, feedback, health routes
│   │   ├── services/           # UntrustedContent, PromptInjection, Access, RepositoryEvidence, LLM, PDF, Integrity
│   │   ├── tests/              # 33 Vitest suites (251 tests) covering regression, security, RBAC & DAG
│   │   ├── validators/         # Zod schemas for agent outputs and API requests
│   │   └── workflows/          # Parallel DAG recruitment orchestrator
│   └── package.json
├── docs/                       # Engineering & Product Documentation
│   ├── architecture/           # V2 vs V3 comparison, DAG design, DB isolation
│   ├── security/               # Prompt injection defense & threat model
│   ├── parallel-processing/    # DAG orchestrator & concurrency policies
│   ├── product/                # Implementation report, user/admin manual, evaluator guides
│   └── testing/                # Test reports & EMPIRICAL_BENCHMARK_RESULTS.json
├── samples/                    # Synthetic evaluation resumes & fixtures
├── submission/                 # Historical submission artifacts & screenshots
├── .env.example                # Sanitized environment configuration template
├── .gitignore                  # Secret and credential exclusion rules
├── package.json                # Workspace root
└── README.md                   # Project overview & documentation
```

---

## 4. Key Feature Highlights

### A. Parallel DAG Processing
- After Stage 1 (`resumeParser`) completes, four branches run concurrently: `skillsAnalysis`, `resumeIntegrity`, `verifyRepository` (GitHub evidence verification), and `draft` (PII-masked `draftQuestions`).
- Outcomes are collected with `Promise.all(branches.map(settled))`, preserving per-branch failure isolation (`unavailableIntegrity`, `unverified` repository status, or withheld scoring on extraction failure) and configurable timeouts (`STAGE_TIMEOUT_MS = 60000`).

### B. MongoDB Database Isolation
- Explicit connection override: `MONGODB_DB_NAME=talentflow_cyphermatrix_v3`.
- Tested and verified (`node server/src/scripts/verifyDbIsolation.js`): writes in V3 stay isolated from V2 collections.

### C. Resume Versioning & Stale Array Prevention
- Persistent `Candidate` identity linked to immutable `ResumeVersion` snapshots (`jobId`, `resumeVersionId`, `parsedProfile`).
- Re-analyzing or retrying earlier revisions preserves each revision's own experience and project history without cross-version leakage.

### D. Multi-Layer Prompt Injection Defense & Security Holds
- **Dynamic Nonce Boundaries**: Untrusted resume and job descriptions are wrapped with random 16-hex nonces:
  `<UNTRUSTED_CANDIDATE_RESUME_nonce_xxxx> ... </UNTRUSTED_CANDIDATE_RESUME_nonce_xxxx>`
- **Special Token Sanitization**: Neutralizes ChatML `<|im_start|>`, `<|im_end|>` and LLaMA `[INST]` delimiters.
- **Deterministic Veto & Review Hold**: Clamps recommendations when score thresholds fail and enforces a backend security review hold (`/runs/:id/security-review`) on `BLOCKED` submissions before shortlisting.

### E. Public Landing Page & Sandbox Trial (`/demo`)
- Recruiter-centric public landing page (`/`) and interactive trial sandbox (`/demo`).
- Visitors can paste a **custom résumé**, **custom job description**, or **both** (minimum **20 trimmed characters** per custom field), or select a preloaded sample for either field.
- The server selects the active trial provider (`trialSettings.trialProvider`, defaulting to `mock`) and enforces per-IP rate limiting.

---

## 5. Local Setup (Quick Start)

Run these commands from the repository root (`talentflow-ai-cyphermatrix-v3/`):

1. **Install dependencies:**
   ```bash
   npm ci
   ```
2. **Configure server environment (`server/.env`):**
   ```bash
   cp .env.example server/.env
   ```
   Edit `server/.env` and set:
   - `MONGODB_URI=<your-mongodb-atlas-uri>`
   - `MONGODB_DB_NAME=talentflow_cyphermatrix_v3`
   - `JWT_SECRET=<your-long-random-jwt-secret>`
   - `ADMIN_BOOTSTRAP_SECRET=<your-admin-bootstrap-secret>`
   - `LLM_PROVIDER=mock` (or set a live provider key such as `OPENAI_API_KEY` with `LLM_MOCK=false`)
3. **Start the full-stack development server:**
   ```bash
   npm run dev
   ```
   - Backend API: `http://localhost:5000/api/health`
   - Frontend UI: `http://localhost:5173`
4. **First-time Organization Admin setup:**
   - Open `http://localhost:5173/auth` and click **First-time Organization Admin Setup**.
   - Enter Name, Email, Password (min 6 chars), Organization ID (e.g., `org_default`), and the `ADMIN_BOOTSTRAP_SECRET` value from `server/.env`.
   - New Recruiters, HR / Hiring Managers, and Employees / Reviewers who register via `/auth` remain in **Pending Approval** until an Admin approves them under **Admin → Users**.

---

## 6. Verification & Testing Instructions

### Run Backend Vitest Test Suite (Zero Dependencies / Offline Mock Ready)
```bash
npm --prefix server test
```
*Expected Result: 33 test files passed, 252 tests passed (100% pass rate).*  
*(Note: [docs/testing/BENCHMARK_AND_VERIFICATION_REPORT.md](docs/testing/BENCHMARK_AND_VERIFICATION_REPORT.md) records an earlier 30-file / 226-test milestone; [docs/product/V3_IMPLEMENTATION_REPORT.md](docs/product/V3_IMPLEMENTATION_REPORT.md) and the suite above reflect the current codebase.)*

### Verify Database Isolation
```bash
node server/src/scripts/verifyDbIsolation.js
```
*Expected Result: Confirms connection to `talentflow_cyphermatrix_v3` and zero write leakage into V2.*

### Run Empirical V2 vs V3 Benchmark
```bash
node server/src/scripts/benchmarkV2vsV3.js
```
*Expected Result: Measures median overall pipeline and Stage 2 analysis phase execution times across 3 iterations and writes `docs/testing/EMPIRICAL_BENCHMARK_RESULTS.json`.*

### Build Production Client Bundle
```bash
npm run build
```
*Expected Result: Vite transforms and bundles the client into `client/dist`.*

---

## 7. Documentation & Deployment

- **Current Work & Status:** [docs/CURRENT_WORK.md](docs/CURRENT_WORK.md)
- **UX Enhancements Report:** [docs/UX_ENHANCEMENTS.md](docs/UX_ENHANCEMENTS.md)
- **Internship Progress Report:** [docs/INTERNSHIP_PROGRESS_REPORT.md](docs/INTERNSHIP_PROGRESS_REPORT.md)
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)
- **Complete V3 Implementation Report:** [docs/product/V3_IMPLEMENTATION_REPORT.md](docs/product/V3_IMPLEMENTATION_REPORT.md)
- **Evaluator Manual (Aush Sir):** [docs/product/AUSH_SIR_EVALUATION_GUIDE.md](docs/product/AUSH_SIR_EVALUATION_GUIDE.md)
- **Short Summary for Evaluator:** [docs/product/AUSH_SIR_SHORT_SUMMARY.md](docs/product/AUSH_SIR_SHORT_SUMMARY.md)
- **User & Admin Manual:** [docs/product/USER_AND_ADMIN_MANUAL.md](docs/product/USER_AND_ADMIN_MANUAL.md)
- **V2 Repository (Preserved):** [https://github.com/dharmikvaliya/TalentFlow-AI-CypherMatrix](https://github.com/dharmikvaliya/TalentFlow-AI-CypherMatrix)
- **V3 Repository:** [https://github.com/dharmikvaliya/talentflow-ai-cyphermatrix-v3](https://github.com/dharmikvaliya/talentflow-ai-cyphermatrix-v3)
- **Backend Deployment (Render):** `https://talentflow-ai-cyphermatrix-v3.onrender.com` (`rootDir: server`, `MONGODB_DB_NAME=talentflow_cyphermatrix_v3`, `REQUIRE_AUTH=true`, requires `JWT_SECRET` and `ADMIN_BOOTSTRAP_SECRET`)
- **Frontend Deployment (Vercel):** `client/` built with `VITE_API_URL=https://talentflow-ai-cyphermatrix-v3.onrender.com`

---

## 8. Credits

Developed by **Dharmik Valiya** as an independent V3 architecture upgrade for TalentFlow AI.
