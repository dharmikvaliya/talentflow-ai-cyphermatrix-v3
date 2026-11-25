# TalentFlow AI V3: Execution Dependency Graph & DAG Specification

## 1. Context & Rationale

In TalentFlow AI V2, all 7 pipeline stages were executed sequentially inside a single loop:
```javascript
for (let i = startFromStageIndex; i < STAGES_CONFIG.length; i++) {
  const stageConfig = STAGES_CONFIG[i];
  const result = await executeStage({ stageConfig, state, stageIndex: i, run });
  ...
}
```

While simple, this sequential execution suffers from major drawbacks:
1. **Unnecessary Latency**: Stage 2 (`skillsAnalysis`) and Stage 3 (`resumeIntegrity`) both only depend on the parsed candidate profile and the job description. Running them sequentially doubles the wait time.
2. **Cascading Failure**: A delay or minor non-fatal issue in skills parsing stalls integrity detection.
3. **No Granular Concurrency Controls**: No capability to bound concurrent LLM calls or retry individual sub-branches without resetting the entire downstream pipeline.

---

## 2. Granular Input & Output Dependency Analysis

| Stage / Task | Input Requirements | Output Provided | Downstream Dependents | Can Run in Parallel? |
| :--- | :--- | :--- | :--- | :--- |
| **Stage 1: Resume Parser** | `rawText` | `parsedProfile` (structured personal info, education, experience, projects, skills, achievements) | Stages 2A, 2B, 2C | **No** (Root Stage) |
| **Stage 2A: Skills Analysis** | `parsedProfile`, `jobDescription`, `rawText` | `skillsAnalysis` (matched skills, missing skills, relevance scores, requirement matches) | Stage 3 (Scoring), Stage 4 (Questions) | **Yes** (Concurrent with 2B & 2C) |
| **Stage 2B: Resume Integrity Analysis** | `rawText`, `parsedProfile`, `jobDescription` | `resumeIntegrity` (repetition metrics, JD overlap stuffing, prompt injection markers, generic buzzwords, integrity risk level) | Stage 3 (Scoring), Stage 4 (Questions), Stage 5 (Recommendation) | **Yes** (Concurrent with 2A & 2C) |
| **Stage 2C: Evidence Grounding & Timeline Engine** | `parsedProfile`, `rawText` | `evidenceAnalysis` (education timeline verification, employment gap detection, grounded quote verification) | Stage 3 (Scoring), Stage 4 (Questions) | **Yes** (Concurrent with 2A & 2B) |
| **Stage 3: Deterministic Candidate Scoring** | `parsedProfile`, `skillsAnalysis`, `resumeIntegrity`, `evidenceAnalysis` | `scoring` (100-point 5-dimension rubric breakdown, strengths, gaps, disqualification flags) | Stage 4 (Questions), Stage 5 (Recommendation) | **No** (Depends on completion of 2A, 2B, 2C) |
| **Stage 4: Interview Question Generator** | `parsedProfile`, `skillsAnalysis`, `scoring.strengths`, `scoring.gaps`, `resumeIntegrity` | `interviewQuestions` (technical depth, behavioral, verification questions for flagged integrity risks) | Stage 5 (Recommendation), Stage 6 (Report) | **No** (Requires scoring gaps & integrity flags) |
| **Stage 5: Hiring Recommendation Agent** | `parsedProfile`, `skillsAnalysis`, `scoring`, `interviewQuestions`, `resumeIntegrity` | `recommendation` (recommendation tier, executive rationale, hiring guardrails check) | Stage 6 (Report) | **No** (Requires all prior evaluation outputs) |
| **Stage 6: Final Audit Report Assembler** | All validated stage outputs | `finalReport` (consolidated audit report, candidate overview, export formats) | Downstream Consumers (UI, PDF, ATS) | **No** (Terminal Stage) |

---

## 3. Visual Dependency Graph (Mermaid DAG)

```mermaid
flowchart TD
    classDef root fill:#4f46e5,stroke:#3730a3,stroke-width:2px,color:#fff;
    classDef parallel fill:#0284c7,stroke:#0369a1,stroke-width:2px,color:#fff;
    classDef barrier fill:#059669,stroke:#047857,stroke-width:2px,color:#fff;
    classDef downstream fill:#d97706,stroke:#b45309,stroke-width:2px,color:#fff;
    classDef terminal fill:#dc2626,stroke:#b91c1c,stroke-width:2px,color:#fff;

    Start([Incoming Resume PDF & Job Description]) --> S1[Stage 1: Resume Parser Agent]:::root
    
    subgraph ParallelPhase ["Concurrent Analysis Phase (Bounded Concurrency = 3)"]
        S1 --> S2A[Stage 2A: Skills & Requirements Matcher]:::parallel
        S1 --> S2B[Stage 2B: Resume Integrity & Injection Guard]:::parallel
        S1 --> S2C[Stage 2C: Evidence & Timeline Verification]:::parallel
    end

    S2A --> Barrier{{Join & Validate All Parallel Results}}:::barrier
    S2B --> Barrier
    S2C --> Barrier

    Barrier --> S3[Stage 3: Deterministic Candidate Scoring]:::barrier
    S3 --> S4[Stage 4: Targeted Interview Question Generator]:::downstream
    S4 --> S5[Stage 5: Hiring Recommendation Agent]:::downstream
    S5 --> S6[Stage 6: Final Audit Report Assembler]:::terminal

    S6 --> Done([Completed Workflow Run & Persisted Artifacts])
```

---

## 4. Execution Rules & Fault-Tolerance Policy

1. **Bounded Concurrency**:
   - Concurrency limit `CONCURRENCY_LIMIT = 4` to prevent provider rate limiting (HTTP 429).
2. **`Promise.allSettled` Synchronization**:
   - The parallel phase uses `Promise.allSettled` so that an issue in one branch does not abruptly abort the sibling branches.
3. **Safe Branch Fallbacks**:
   - If an LLM branch in 2A fails after retries, safe fallback synthetic mocks or partial matching are provided with an explicit `fallbackUsed: true` flag.
   - If 2B fails, the integrity engine safely defaults to `riskLevel: 'medium'` and `reviewRequired: true` to prevent uninspected resumes from passing automatically.
4. **Deterministic Post-Validation**:
   - Scoring strictly begins only after all Stage 2 branches have finalized or safely fallen back.
   - Guardrails enforce that no candidate score can be altered by LLM text hallucinations.
