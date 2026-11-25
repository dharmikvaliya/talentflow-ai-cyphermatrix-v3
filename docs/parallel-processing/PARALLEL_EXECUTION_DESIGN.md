# TalentFlow AI V3: Parallel Processing Architecture & DAG Orchestrator

## 1. Overview & Architectural Goals

The TalentFlow AI V3 Parallel Processing Architecture replaces the V2 sequential pipeline with a **bounded, resilient Directed Acyclic Graph (DAG)** execution engine.

### Key Performance Goals:
1. **Latency Reduction**: Reduce candidate processing latency by 35%–50% by executing non-dependent analysis stages concurrently.
2. **Bounded Concurrency**: Restrict maximum concurrent LLM API requests (`PARALLEL_CONCURRENCY_LIMIT = 4`) to prevent HTTP 429 provider rate-limiting.
3. **Fault-Tolerant Merging**: Use `Promise.allSettled` with stage-level timeouts and retries so that branch anomalies do not panic the orchestrator.
4. **Deterministic Synchronization Barrier**: Ensure that deterministic scoring and hiring guardrails execute only after all parallel analysis branches have completed and validated their outputs.

---

## 2. DAG Topology & Stage Dependencies

```
[Raw Resume PDF & Job Description]
               │
               ▼
   [Stage 1: Resume Parser] (Sequential Root)
               │
               ├────────────────────────┬────────────────────────┐
               ▼                        ▼                        ▼
     [Branch 2A: Skills]      [Branch 2B: Integrity]   [Branch 2C: Evidence]
     - Semantic matching      - Heuristic repetitions  - Timeline verification
     - Requirement gap map    - JD phrase stuffing     - Quote grounding
     - Category breakdown     - Prompt injection guard - Employment continuity
               │                        │                        │
               └────────────────────────┼────────────────────────┘
                                        ▼
                   [Synchronization Barrier & State Merger]
                                        │
                                        ▼
                  [Stage 3: Deterministic Candidate Scoring]
                    - 5-dimension rubric (0–100)
                    - Hard-coded disqualification veto (<45)
                                        │
                                        ▼
                  [Stage 4: Targeted Interview Questions]
                    - Technical depth probes for gaps
                    - Verification questions for flagged integrity risks
                                        │
                                        ▼
                  [Stage 5: Strategic Recommendation Agent]
                    - Executive recommendation tier
                    - Hiring guardrail enforcement
                                        │
                                        ▼
                  [Stage 6: Final Audit Report Assembler]
                    - Markdown, JSON, and PDF export
```

---

## 3. Concurrency, Timeout & Retry Policies

### 3.1 Bounded Concurrency
To ensure provider stability across OpenAI, Groq, OpenRouter, and local Ollama instances, concurrency is capped at `PARALLEL_CONCURRENCY_LIMIT` (default 4).

### 3.2 Stage Timeout Enforcement
Every stage is wrapped in a hard timeout barrier:
`STAGE_TIMEOUT_MS = 60000` (60 seconds).
If an LLM provider hangs or fails to stream tokens, the branch times out explicitly rather than holding the pipeline hostage indefinitely.

### 3.3 Partial Failure & Safe Fallback
- If **Branch 2A (Skills Analysis)** fails after its retry, it marks `fallbackUsed: true` and loads deterministic rule-based keyword matching.
- If **Branch 2B (Resume Integrity)** fails, it safely defaults to `riskLevel: 'medium'` with `reviewRequired: true`, ensuring that suspicious resumes are not passed without human verification.
- **Stage 3 (Scoring)** executes deterministically once all parallel branches resolve.

---

## 4. Benchmark Methodology: V2 vs V3

We benchmark V2 vs V3 using the standard synthetic candidate dataset:
- Senior Full-Stack Engineer resume
- Keyword-Stuffed resume
- Mid-Level Engineer resume
- Adversarial Injection resume

### Metrics Tracked:
1. **Median Execution Latency (seconds)**
2. **Provider API Calls & Token Consumption**
3. **Branch Failure / Recovery Rate**
4. **Scoring Consistency & Determinism**
