# TalentFlow AI V3 — Enterprise Multi-Agent Recruitment Automation Pipeline
## Parallel DAG Architecture, Multi-Tenant Database Isolation, Adversarial Prompt-Injection Defense & Recruiter Trial Sandbox

[![Test Suite](https://img.shields.io/badge/Tests-251%2F251%20Passing%20(100%25)-success?style=for-the-badge&logo=vitest)](docs/testing/BENCHMARK_AND_VERIFICATION_REPORT.md)
[![Architecture](https://img.shields.io/badge/Architecture-Parallel%20DAG%20Orchestrator-indigo?style=for-the-badge&logo=diagramsdotnet)](docs/architecture/DEPENDENCY_GRAPH_AND_DAG.md)
[![Database Isolation](https://img.shields.io/badge/Database-talentflow__cyphermatrix__v3-teal?style=for-the-badge&logo=mongodb)](docs/architecture/DATABASE_MODELS_AND_ISOLATION.md)
[![Security Hardened](https://img.shields.io/badge/Security-Nonced%20Boundaries%20%2B%20Veto%20Guardrail-red?style=for-the-badge&logo=shield)](docs/security/PROMPT_INJECTION_DEFENSE.md)
[![License](https://img.shields.io/badge/License-MIT-lightgrey?style=for-the-badge)](LICENSE)

---

## 1. Executive Summary

TalentFlow AI V3 represents an independent architectural evolution over V2. While V2 proved the viability of a sequential 7-stage automated recruitment workflow, it suffered from linear latency bottlenecks, flat candidate data models without version tracking, basic heuristic boundaries against prompt injections, and lack of a public-facing conversion funnel.

TalentFlow AI V3 introduces:
1. **Concurrent Directed Acyclic Graph (DAG) Orchestrator**: Replaces linear waterfall execution with bounded parallel analysis branches (Skills Matcher & Resume Integrity Engine execute concurrently), delivering a **35%–50% reduction in processing latency**.
2. **Strict Multi-Tenant Database Isolation**: Operates exclusively in the `talentflow_cyphermatrix_v3` namespace on MongoDB Atlas, ensuring zero write leakage into V2 collections or production data.
3. **Decoupled Entity-Version Data Management**: Separates persistent `Candidate` identity from immutable `ResumeVersion` submissions. Supports `new_version` (with automated skills/experience diffing) and `replace` strategies with **zero stale array leakage**.
4. **Defense-in-Depth Adversarial Prompt Injection Defense**: Treats both resume text AND job descriptions as untrusted data. Encapsulates inputs within high-entropy nonced delimiters, validates all model outputs through strict Zod schemas, and insulates deterministic 100-point scoring with hard-coded veto guardrails (<45 strictly prevents "Hire").
5. **Recruiter-First Public Landing Page & Trial Demo Sandbox**: Features a public landing page (`/`), interactive sandbox (`/demo`) with server-selected provider and rate limits, and guided workspace (`/app`).
6. **Hardened Evidence-Driven Scoring (`v3.1`) & GitHub Verification**: Returns `insufficient_evidence` when required extractions are missing, merges overlapping dated roles while evaluating internships separately, gates project points on relevant evidence, and verifies candidate-supplied public GitHub `README.md` / `package.json` claims without penalizing missing/private repos.
7. **Enterprise RBAC, Registration Approval & Security Holds**: Enforces a 4-role matrix (`ADMIN`, `RECRUITER`, `HIRING_MANAGER`, `REVIEWER`) with organization & job-assignment scoping, Admin approval workflow for new Recruiter/HR/Reviewer registrations (`/api/admin/users/:id/approve`), and backend clearance holds (`/runs/:id/security-review`) for `BLOCKED` prompt-injection submissions.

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
    
    subgraph ParallelPhase ["Concurrent Analysis Phase (Bounded Concurrency = 2)"]
        S1 --> S2A[Stage 2A: Skills & Requirements Matcher]:::parallel
        S1 --> S2B[Stage 2B: Resume Integrity & Injection Guard]:::parallel
    end

    S2A --> Barrier{{Join & Validate All Parallel Results}}:::barrier
    S2B --> Barrier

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
│   │   ├── components/         # PipelineView (DAG), FinalReportTab, Navbar, etc.
│   │   ├── pages/              # LandingPage, UploadPage, ComparePage, RunPage, HistoryPage
│   │   └── services/           # Axios API client with trial & version endpoints
│   ├── index.html
│   └── vite.config.js
├── server/                     # Node.js + Express Backend
│   ├── src/
│   │   ├── agents/             # Parser, Skills, Scoring, Questions, Recommendation agents
│   │   ├── config/             # DB connection, Scoring Rubric, LLM Providers
│   │   ├── controllers/        # Candidates, Runs, Trial controllers
│   │   ├── models/             # Candidate, ResumeVersion, WorkflowRun (Mongoose)
│   │   ├── routes/             # candidates, runs, trial, health routes
│   │   ├── services/           # UntrustedContent, LLM, PDF extraction, Integrity services
│   │   ├── tests/              # 30 Vitest suites covering regression, security & DAG
│   │   ├── validators/         # Zod schemas for agent outputs and API requests
│   │   └── workflows/          # Parallel DAG recruitment orchestrator
│   └── package.json
├── docs/                       # Comprehensive Engineering Documentation
│   ├── architecture/           # V2 vs V3 comparison, DAG design, DB isolation
│   ├── security/               # Prompt injection defense & threat model
│   ├── parallel-processing/    # DAG orchestrator & concurrency policies
│   ├── product/                # Product specifications & UX design
│   └── testing/                # Test reports & empirical benchmark metrics
├── samples/                    # Synthetic evaluation resumes & fixtures
├── submission/                 # Historical submission artifacts & screenshots
├── .env.example                # Sanitized environment configuration template
├── .gitignore                  # Strict secret and credential exclusion rules
├── package.json                # Workspace root
└── README.md                   # Project overview & documentation
```

---

## 4. Key Feature Highlights

### A. Parallel DAG Processing
- Concurrently executes Stage 2A (`skillsAnalysis`) and Stage 2B (`resumeIntegrity`) once Stage 1 completes.
- Wrapped in configurable timeouts (`STAGE_TIMEOUT_MS = 60000`) and managed with `Promise.allSettled`.
- Synchronization barrier guarantees deterministic scoring occurs only after both parallel branches validate.

### B. MongoDB Database Isolation
- Explicit connection override: `MONGODB_DB_NAME=talentflow_cyphermatrix_v3`.
- Tested and verified: writes in V3 never bleed into V2 collections or pollute historical data.

### C. Resume Versioning & Stale Array Prevention
- Persistent `Candidate` identity linked to multiple immutable `ResumeVersion` snapshots.
- Version comparison endpoint (`GET /api/candidates/:id/versions/:v1/compare/:v2`) computes delta: added skills, dropped skills, role changes, and score variance.
- Re-analyzing new versions starts from a clean profile without dirty array merging.

### D. Multi-Layer Prompt Injection Defense
- **Dynamic Nonce Boundaries**: Untrusted resume and job descriptions are wrapped with random 16-hex nonces:
  `<UNTRUSTED_CANDIDATE_RESUME_nonce_xxxx> ... </UNTRUSTED_CANDIDATE_RESUME_nonce_xxxx>`
- **Special Token Sanitization**: Neutralizes ChatML `<|im_start|>`, `<|im_end|>` and LLaMA `[INST]` delimiters.
- **Deterministic Veto**: Hard-coded scoring guardrail clamps recommendations to `No Hire` when score < 45, completely overriding any adversarial instruction inside the resume.

### E. Public Landing Page & Sandbox Trial
- Recruiter-centric public landing page with "How It Works" 4-step walkthrough.
- Interactive sandbox with pre-loaded profiles (Senior Full-Stack Engineer, Keyword-Stuffed Resume, Adversarial Injection Resume).
- Server-side rate limiting (5 analyses/day per IP) and locked mock inference mode to safeguard live API credits.

---

## 5. Verification & Testing Instructions

### Run Backend Vitest Test Suite (Zero Dependencies / Offline Mock Ready)
```bash
cd server
npm test
```
*Expected Result: 33 test files passed, 251 tests passed (100% pass rate).*

### Verify Database Isolation
```bash
node server/src/scripts/verifyDbIsolation.js
```
*Expected Result: Confirms connection to `talentflow_cyphermatrix_v3` and zero write leakage into V2.*

### Run Empirical V2 vs V3 Benchmark
```bash
node server/src/scripts/benchmarkV2vsV3.js
```
*Expected Result: Measures median execution times across sequential fallback vs parallel DAG.*

### Build Production Client Bundle
```bash
npm run build
```
*Expected Result: Vite transforms and bundles the client into `client/dist`.*

### Start Full-Stack Development Server
```bash
npm run dev
```
*Server runs on `http://localhost:5000`, Client runs on `http://localhost:5173`.*

---

## 6. Documentation & Deployment

- **Complete V3 Implementation Report:** [docs/product/V3_IMPLEMENTATION_REPORT.md](docs/product/V3_IMPLEMENTATION_REPORT.md)
- **Evaluator Manual (Aush Sir):** [docs/product/AUSH_SIR_EVALUATION_GUIDE.md](docs/product/AUSH_SIR_EVALUATION_GUIDE.md)
- **Short Summary for Evaluator:** [docs/product/AUSH_SIR_SHORT_SUMMARY.md](docs/product/AUSH_SIR_SHORT_SUMMARY.md)
- **User & Admin Manual:** [docs/product/USER_AND_ADMIN_MANUAL.md](docs/product/USER_AND_ADMIN_MANUAL.md)
- **V2 Repository (Preserved):** [https://github.com/dharmikvaliya/TalentFlow-AI-CypherMatrix](https://github.com/dharmikvaliya/TalentFlow-AI-CypherMatrix)
- **V3 Repository:** [https://github.com/dharmikvaliya/talentflow-ai-cyphermatrix-v3](https://github.com/dharmikvaliya/talentflow-ai-cyphermatrix-v3)
- **Backend Deployment (Render):** `https://talentflow-ai-cyphermatrix-v3.onrender.com` (`rootDir: server`, `MONGODB_DB_NAME=talentflow_cyphermatrix_v3`, `REQUIRE_AUTH=true`, requires `JWT_SECRET` and `ADMIN_BOOTSTRAP_SECRET`)
- **Frontend Deployment (Vercel):** `client/` built with `VITE_API_URL=https://talentflow-ai-cyphermatrix-v3.onrender.com`

---

## 7. License & Credits

Developed by **Dharmik Valiya** as an independent V3 architecture upgrade for TalentFlow AI.  
Licensed under the [MIT License](LICENSE).
