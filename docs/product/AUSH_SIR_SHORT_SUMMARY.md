# TalentFlow AI V3 — Short Report (For Aush Sir)

**GitHub Repository:** https://github.com/dharmikvaliya/talentflow-ai-cyphermatrix-v3  
**Full Report & Guide:** `docs/product/V3_IMPLEMENTATION_REPORT.md` & `docs/product/AUSH_SIR_EVALUATION_GUIDE.md`

### Admin Access for Evaluation
- **Email:** `admin@talentflow.ai`
- **Password:** `<ADMIN_PASSWORD>` *(shared privately)*
- **Organization ID:** `org_default`
- **Admin Bootstrap Secret:** `<ADMIN_BOOTSTRAP_SECRET>` *(set in server `.env` / Render Environment)*

### Key Improvements Implemented in V3
1. **Scoring Fixes (`v3.1`):**
   - Returns `insufficient_evidence` when required extraction is missing (no inflated scores) and separates absent preferred requirements (`not_applicable`).
   - Calculates experience from merged dated roles and evaluates internships separately so an older internship never erases years of work history.
   - Awards project points strictly for relevant work backed by evidence.
2. **Security, RBAC & Admin Registration Approval:**
   - Enforces organization and job-assignment access checks across all reads, retries, reviews, and exports.
   - Enforces a backend review hold on `BLOCKED` prompt-injection runs (`409 REVIEW_REQUIRED`) until an authorized reviewer records clearance, keeping capability scores separate from security status.
   - New **Recruiter**, **HR / Hiring Manager**, and **Employee / Reviewer** registrations stay in **Pending Approval** until an Admin approves them in **Admin → Users** before they can sign in.
3. **Resume Versioning & Comparison:**
   - Stores immutable `ResumeVersion` snapshots (`jobId`, `resumeVersionId`, `parsedProfile`) per upload so retrying earlier revisions never mixes data, and computes `experienceYears` from actual dates.
4. **Parallel Processing & GitHub Verification:**
   - Runs `Skills Analysis` and `Resume Integrity` concurrently with independent failure reporting and PII-masked `draftQuestions`.
   - Verifies candidate-supplied public GitHub `README.md` / `package.json` claims with exact file/line passages and timestamps (marking private/missing repos `unverified` without lowering scores).
5. **Verification:** 33/33 test files (251/251 tests) passing, clean Vite production build, isolated `talentflow_cyphermatrix_v3` MongoDB database, and live `gpt-4.1-mini` verification completed.
