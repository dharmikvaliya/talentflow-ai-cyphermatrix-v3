import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../app.js';
import { resetDemoRateLimits } from '../controllers/runs.controller.js';

describe('TalentFlow AI V3: Controlled Trial Experience & Sandbox Suite', () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    return new Promise((resolve) => {
      server = app.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    return new Promise((resolve) => {
      server.close(resolve);
    });
  });

  beforeEach(() => {
    resetDemoRateLimits();
  });

  it('1. GET /api/trial/sample-data returns preloaded candidates and job descriptions', async () => {
    const res = await fetch(`${baseUrl}/api/trial/sample-data`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.candidates).toBeDefined();
    expect(data.jobDescriptions).toBeDefined();
    expect(data.candidates.length).toBeGreaterThanOrEqual(3);
    expect(data.jobDescriptions.length).toBeGreaterThanOrEqual(2);

    const seniorCandidate = data.candidates.find(c => c.id === 'sample_candidate_senior_fullstack');
    expect(seniorCandidate).toBeDefined();
    expect(seniorCandidate.rawText).toContain('Sarah Connor');
  });

  it('2. POST /api/trial/run executes trial analysis using preloaded sample candidate and JD', async () => {
    const res = await fetch(`${baseUrl}/api/trial/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidateSampleId: 'sample_candidate_senior_fullstack',
        jobDescriptionSampleId: 'jd_senior_fullstack'
      })
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.runId).toBeDefined();
    expect(data.isTrial).toBe(true);
    expect(data.status).toBe('pending');
    expect(data.remainingTrialRuns).toBeDefined();
  });

  it('3. POST /api/trial/run rejects empty or invalid custom payloads', async () => {
    const res = await fetch(`${baseUrl}/api/trial/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customRawText: 'Too short',
        customJobDescription: 'Also too short'
      })
    });

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });

  it('4. POST /api/trial/run enforces server-side rate limits per IP', async () => {
    process.env.TRIAL_MAX_RUNS_PER_IP = '2';

    // First run
    const res1 = await fetch(`${baseUrl}/api/trial/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidateSampleId: 'sample_candidate_senior_fullstack',
        jobDescriptionSampleId: 'jd_senior_fullstack'
      })
    });
    expect(res1.status).toBe(201);

    // Second run
    const res2 = await fetch(`${baseUrl}/api/trial/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidateSampleId: 'sample_candidate_senior_fullstack',
        jobDescriptionSampleId: 'jd_senior_fullstack'
      })
    });
    expect(res2.status).toBe(201);

    // Third run exceeds limit of 2
    const res3 = await fetch(`${baseUrl}/api/trial/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidateSampleId: 'sample_candidate_senior_fullstack',
        jobDescriptionSampleId: 'jd_senior_fullstack'
      })
    });
    expect(res3.status).toBe(429);
    const data3 = await res3.json();
    expect(data3.error.code).toBe('TRIAL_LIMIT_REACHED');

    // Reset limit
    process.env.TRIAL_MAX_RUNS_PER_IP = '5';
  });

  it('5. GET /api/trial/runs/:id returns trial runs and blocks non-trial runs with 403', async () => {
    const { initializeWorkflowRun } = await import('../workflows/recruitment.workflow.js');
    const trialRun = await initializeWorkflowRun({
      candidateId: 'trial_cand_test',
      jobDescription: 'Sample JD for trial run verification.',
      isTrial: true
    });
    const prodRun = await initializeWorkflowRun({
      candidateId: 'prod_cand_test',
      jobDescription: 'Sample JD for production run verification.',
      isTrial: false
    });

    const okRes = await fetch(`${baseUrl}/api/trial/runs/${trialRun._id}`);
    expect(okRes.status).toBe(200);

    const blockedRes = await fetch(`${baseUrl}/api/trial/runs/${prodRun._id}`);
    expect(blockedRes.status).toBe(403);
  });
});
