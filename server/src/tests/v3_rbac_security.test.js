import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../app.js';
import { memoryUsers, memoryJobs, memoryFeedbacks, memoryAuditLogs } from '../middleware/auth.js';
import { initializeWorkflowRun } from '../workflows/recruitment.workflow.js';

describe('TalentFlow AI V3: RBAC & Server-Side Authorization Security Suite', () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    process.env.ADMIN_BOOTSTRAP_SECRET = 'integration-only-secret';
    return new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    delete process.env.ADMIN_BOOTSTRAP_SECRET;
    return new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    memoryUsers.clear();
    memoryJobs.clear();
    memoryFeedbacks.clear();
    memoryAuditLogs.length = 0;
  });

  it('1. public registration strictly prevents self-promotion to ADMIN', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sneaky User',
        email: 'sneaky@test.com',
        password: 'password123',
        role: 'ADMIN',
        organizationId: 'org_sec_1'
      })
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.user.role).toBe('RECRUITER');
    expect(data.user.role).not.toBe('ADMIN');
    expect(data.token).toBeDefined();
  });

  it('2. bootstrap-admin creates the first ADMIN securely and blocks subsequent bootstrap attempts', async () => {
    const res1 = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'First Admin', bootstrapSecret: 'integration-only-secret',
        email: 'admin@org1.com',
        password: 'password123',
        organizationId: 'org_boot'
      })
    });
    expect(res1.status).toBe(201);
    const data1 = await res1.json();
    expect(data1.user.role).toBe('ADMIN');

    // Second bootstrap attempt in same org must fail closed (403)
    const res2 = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Second Admin', bootstrapSecret: 'integration-only-secret',
        email: 'admin2@org1.com',
        password: 'password123',
        organizationId: 'org_boot'
      })
    });
    expect(res2.status).toBe(403);
    const data2 = await res2.json();
    expect(data2.error.code).toBe('ADMIN_ALREADY_BOOTSTRAPPED');
  });

  it('3. protected endpoints fail closed (401) when unauthenticated', async () => {
    const endpoints = ['/api/admin/users', '/api/jobs', '/api/auth/me', '/api/admin/audit-logs'];
    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep}`);
      expect(res.status).toBe(401);
    }
  });

  it('4. enforces role permissions: REVIEWER cannot access admin routes, create jobs, or switch LLM providers', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Panel Reviewer',
        email: 'reviewer@org2.com',
        password: 'password123',
        role: 'REVIEWER',
        organizationId: 'org_rbac'
      })
    });
    const { token: reviewerToken } = await regRes.json();

    // Admin route blocked
    const adminRes = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: `Bearer ${reviewerToken}` }
    });
    expect(adminRes.status).toBe(403);

    // Job creation blocked
    const jobRes = await fetch(`${baseUrl}/api/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${reviewerToken}`
      },
      body: JSON.stringify({
        title: 'Unauthorized Job',
        description: 'This should be blocked for a reviewer role.'
      })
    });
    expect(jobRes.status).toBe(403);

    // Provider switch blocked
    const provRes = await fetch(`${baseUrl}/api/providers/active`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${reviewerToken}`
      },
      body: JSON.stringify({ provider: 'mock' })
    });
    expect(provRes.status).toBe(403);
  });

  it('5. enforces cross-organization isolation on jobs and feedback', async () => {
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Recruiter Alpha',
        email: 'alpha@orga.com',
        password: 'password123',
        role: 'RECRUITER',
        organizationId: 'org_alpha'
      })
    });
    const { token: tokenA } = await regA.json();

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Recruiter Beta',
        email: 'beta@orgb.com',
        password: 'password123',
        role: 'RECRUITER',
        organizationId: 'org_beta'
      })
    });
    const { token: tokenB } = await regB.json();

    // Org Alpha creates a job
    const jobRes = await fetch(`${baseUrl}/api/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({
        title: 'Alpha Confidential Role',
        description: 'Detailed confidential job description for organization alpha.'
      })
    });
    expect(jobRes.status).toBe(201);
    const { job } = await jobRes.json();

    // Org Beta tries to read Org Alpha's job -> 403 Forbidden
    const crossRead = await fetch(`${baseUrl}/api/jobs/${job._id}`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    expect(crossRead.status).toBe(403);
  });

  it('6. allows REVIEWER to submit structured feedback and ADMIN to inspect audit logs', async () => {
    const bootRes = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Org Admin', bootstrapSecret: 'integration-only-secret',
        email: 'admin@orgfb.com',
        password: 'password123',
        organizationId: 'org_default'
      })
    });
    const { token: adminToken } = await bootRes.json();

    const revRes = await fetch(baseUrl + '/api/admin/users', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + adminToken },
      body: JSON.stringify({ name: 'Tech Reviewer', email: 'tech@orgfb.com', password: 'password123', role: 'REVIEWER' })
    });
    const { user: reviewer } = await revRes.json();
    const login = await fetch(baseUrl + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: reviewer.email, password: 'password123' }) });
    const { token: revToken } = await login.json();
    memoryJobs.set('feedback-job', { _id: 'feedback-job', organizationId: 'org_default', assignedUserIds: [reviewer.id] });

    const run = await initializeWorkflowRun({
      candidateId: 'cand_fb_1', jobId: 'feedback-job',
      jobDescription: 'Senior Engineer role requiring Node.js and React.'
    });

    const fbRes = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${revToken}`
      },
      body: JSON.stringify({
        runId: run._id.toString(),
        rating: 5,
        decision: 'shortlist',
        comments: 'Strong system architecture evidence in experience section.'
      })
    });
    expect(fbRes.status).toBe(201);
    const { feedback } = await fbRes.json();
    expect(feedback.reviewerRole).toBe('REVIEWER');
    expect(feedback.rating).toBe(5);

    const logsRes = await fetch(`${baseUrl}/api/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(logsRes.status).toBe(200);
    const { logs } = await logsRes.json();
    expect(logs.some(l => l.action === 'FEEDBACK_SUBMITTED')).toBe(true);
  });
});
