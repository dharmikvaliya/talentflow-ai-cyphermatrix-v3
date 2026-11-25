import { describe, it, expect, beforeEach } from 'vitest';
import {
  initializeWorkflowRun,
  executeRecruitmentWorkflow,
  withTimeout,
  STAGES_CONFIG
} from '../workflows/recruitment.workflow.js';

describe('TalentFlow AI V3: Parallel Processing & DAG Orchestrator Suite', () => {
  beforeEach(() => {
    process.env.LLM_MOCK = 'true';
    process.env.LLM_PROVIDER = 'mock';
  });

  const sampleResumeText = `
    Jane Doe
    jane.doe@example.com | 555-0199
    
    Summary: Senior Software Engineer with 6 years experience building distributed systems.
    
    Experience:
    Tech Corp | Senior Backend Engineer | 2021 - Present
    - Designed scalable Node.js microservices handling 15,000 req/sec.
    - Optimized MongoDB aggregations and Redis cache hit ratios.
    
    Education:
    B.S. in Computer Science, State University, 2017
    
    Skills: Node.js, TypeScript, MongoDB, Redis, Docker, Microservices, AWS
  `;

  const sampleJD = `
    Role: Senior Backend Engineer
    Requirements:
    - 4+ years of backend development using Node.js and TypeScript.
    - Deep knowledge of MongoDB and microservice architectures.
    - Experience containerizing services with Docker and deploying to AWS.
  `;

  it('1. executes Stage 2A (Skills) and Stage 2B (Integrity) concurrently in parallel DAG mode', async () => {
    const run = await initializeWorkflowRun({
      candidateId: 'test_cand_dag_1',
      jobDescription: sampleJD
    });

    const completedRun = await executeRecruitmentWorkflow({
      runId: run._id.toString(),
      rawText: sampleResumeText,
      jobDescription: sampleJD,
      executionMode: 'parallel_dag'
    });

    expect(completedRun.status).toBe('completed');
    expect(completedRun.executionMode).toBe('parallel_dag');

    const skillsStage = completedRun.stages.find(s => s.key === 'skillsAnalysis');
    const integrityStage = completedRun.stages.find(s => s.key === 'resumeIntegrity');
    const scoringStage = completedRun.stages.find(s => s.key === 'scoring');

    expect(skillsStage).toBeDefined();
    expect(integrityStage).toBeDefined();
    expect(skillsStage.status).toBe('success');
    expect(integrityStage.status).toBe('success');

    // Both stages should have started concurrently (within milliseconds of each other)
    const skillsStart = new Date(skillsStage.startedAt).getTime();
    const integrityStart = new Date(integrityStage.startedAt).getTime();
    const timeDelta = Math.abs(skillsStart - integrityStart);

    expect(timeDelta).toBeLessThan(100); // executed within 100ms in same event loop tick

    // Scoring stage started strictly after both parallel branches completed
    const scoringStart = new Date(scoringStage.startedAt).getTime();
    const skillsEnd = new Date(skillsStage.endedAt).getTime();
    const integrityEnd = new Date(integrityStage.endedAt).getTime();

    expect(scoringStart).toBeGreaterThanOrEqual(skillsEnd);
    expect(scoringStart).toBeGreaterThanOrEqual(integrityEnd);
  });

  it('2. withTimeout wrapper rejects when execution exceeds threshold', async () => {
    const hangingPromise = new Promise(resolve => setTimeout(resolve, 500));
    await expect(withTimeout(hangingPromise, 50, 'Test Hanging Stage')).rejects.toThrow(
      'Test Hanging Stage timed out after 50ms'
    );
  });

  it('3. withTimeout wrapper resolves when execution finishes within threshold', async () => {
    const fastPromise = Promise.resolve('fast_result');
    const result = await withTimeout(fastPromise, 200, 'Fast Stage');
    expect(result).toBe('fast_result');
  });

  it('4. assigns explicit DAG branches to all pipeline stages in configuration', () => {
    const branches = STAGES_CONFIG.map(s => ({ key: s.key, branch: s.branch }));
    expect(branches).toEqual([
      { key: 'resumeParser', branch: 'root' },
      { key: 'skillsAnalysis', branch: 'parallel_analysis_a' },
      { key: 'resumeIntegrity', branch: 'parallel_analysis_b' },
      { key: 'scoring', branch: 'barrier_scoring' },
      { key: 'interviewQuestions', branch: 'downstream_questions' },
      { key: 'recommendation', branch: 'downstream_recommendation' },
      { key: 'report', branch: 'report_assembler' }
    ]);
  });
});
