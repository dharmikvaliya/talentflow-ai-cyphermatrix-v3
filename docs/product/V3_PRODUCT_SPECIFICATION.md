# TalentFlow AI V3: Product Specification & User Experience Design

## 1. Product Vision

TalentFlow AI V3 bridges the gap between deep AI agent pipelines and intuitive, recruiter-centric decision making. Rather than presenting black-box AI scores or requiring complex API configurations, V3 delivers an enterprise-ready platform that combines:
- **Fast, Responsive Processing**: Powered by a Directed Acyclic Graph (DAG) that executes non-dependent analysis stages concurrently.
- **Explainable, Deterministic Evaluation**: Objective 100-point rubric with direct evidence quotes from applicant resumes.
- **Candidate Data Integrity & Versioning**: Complete separation of persistent applicant identity from individual resume submissions, enabling side-by-side version comparison and zero stale array leakage.
- **Frictionless Public Onboarding**: A recruiter-friendly public landing page featuring an interactive trial sandbox with pre-loaded profiles and server-side safety quotas.

---

## 2. Core User Personas

### 2.1 Corporate Recruiter / Talent Acquisition Specialist
- **Goal**: Quickly screen hundreds of incoming engineering applicants against strict technical requirements without bias or manual resume parsing fatigue.
- **Needs**: Clear summary of strengths, evidence quotes grounded in candidate experience, highlighted skill gaps, and tailored interview probes.
- **Pain Points Solved**: TalentFlow eliminates resume keyword gaming (e.g. repetition stuffing) and flags ungrounded claims.

### 2.2 Engineering Hiring Manager
- **Goal**: Conduct rigorous, targeted technical interviews based on verified candidate capabilities rather than superficial resume claims.
- **Needs**: Deep technical interview questions targeting identified resume gaps and flagged anomalies; transparent score breakdowns across 5 objective dimensions.
- **Pain Points Solved**: Generates project-based probing questions and verification challenges.

### 2.3 Compliance & AI Governance Officer
- **Goal**: Ensure recruitment automation adheres to EEOC, NYC Local Law 144, and responsible AI principles.
- **Needs**: Audit logs, immutable version history, deterministic non-LLM scoring formula, zero protected attribute bias.
- **Pain Points Solved**: Completely separates scoring from LLM opinion; enforces hard-coded hiring guardrails; exports structured JSON audit reports.

---

## 3. Four-Step User Experience Architecture

```
[1. Upload] ───────► [2. Analyse] ───────► [3. Review] ───────► [4. Report]
Drag & drop PDF      Parallel DAG          Interactive          Instant export
Automatic version    executes Parser,      scorecard with       in Markdown,
detection & hash     Skills & Integrity    grounded quotes      JSON audit & PDF
deduplication        concurrently          & interview probes   with human sign-off
```

### Step 1: Upload & Version Ingestion
- Clean drag-and-drop zone accepting single or multi-page PDF resumes up to 5MB.
- **Automatic Version Detection**:
  - Initial Upload: Creates persistent `Candidate` profile and `ResumeVersion` (v1).
  - Update Submission: Prompts recruiter to choose between `'new_version'` (creates v2 with change diffing) or `'replace'` (clean update).
  - Clean State Guarantee: Zero stale array leakage across versions.

### Step 2: Parallel DAG Analysis
- Real-time animated execution tracker displaying concurrent branches:
  - **Branch 2A**: Semantic Skills & Requirement Matching (LLM)
  - **Branch 2B**: Heuristic Resume Integrity & Prompt-Injection Guard (Code Engine)
- Bounded concurrency with automatic retry and fallback handling.

### Step 3: Transparent Scorecard & Evidence Review
- Total Score (0–100) broken down across 5 standardized dimensions:
  1. Required Skills Match (40 pts)
  2. Preferred Skills Match (15 pts)
  3. Relevant Industry Experience (20 pts)
  4. Project Portfolio Alignment (15 pts)
  5. Education & Academic Fit (10 pts)
- Direct quote grounding: Every matched skill and requirement links directly to verifiable text in the applicant's resume.
- Targeted interview question suite: Technical depth, behavioral, and verification questions for integrity anomalies.

### Step 4: Multi-Format Report & Human Override
- Instant download of Markdown (`.md`), structured audit JSON (`.json`), or printable PDF.
- **Recruiter Human-in-the-Loop Verdict**:
  - `Approve for Interview`
  - `Reject Application`
  - `Escalate for Leadership Review`
  - Recruiter notes saved directly to the candidate's audit trail.

---

## 4. Controlled Trial Sandbox Specifications

To provide immediate, zero-risk evaluation without requiring API keys:
1. **Pre-Loaded Candidate Profiles**:
   - *Senior Full-Stack Engineer*: Strong match with verified experience.
   - *Keyword-Stuffed Resume*: Multiple repeated tech buzzwords designed to trigger heuristic integrity alerts.
   - *Adversarial Injection Resume*: Malicious payload attempting delimiter breakout and grading override.
2. **Pre-Loaded Job Requisitions**:
   - Senior Full-Stack Cloud Engineer (React / Node / AWS)
   - Backend AI Systems Engineer (Node / Python / Agentic Pipelines)
3. **Server-Side Guardrails**:
   - Quota: 5 analyses per rolling 24-hour period per IP.
   - Fixed backend provider (Mock or configured tier) with zero exposure of API keys.
   - Complete multi-tenant isolation: Trial users cannot access production candidate databases.
