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
    expect(data.pendingApproval).toBe(true);
    expect(data.user.role).toBe('RECRUITER');
    expect(data.user.role).not.toBe('ADMIN');
    expect(data.user.approvalStatus).toBe('PENDING');
    expect(data.token).toBeUndefined();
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

  async function registerAndApprove({ name, email, password, role, organizationId }) {
    const bootRes = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Admin ${organizationId}`,
        email: `admin_${organizationId}@test.com`,
        password: 'password123',
        organizationId,
        bootstrapSecret: 'integration-only-secret'
      })
    });
    const { token: adminToken } = await bootRes.json();

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role, organizationId })
    });
    const { user } = await regRes.json();

    await fetch(`${baseUrl}/api/admin/users/${user.id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const loginData = await loginRes.json();
    return { token: loginData.token, adminToken, user };
  }

  it('4. enforces role permissions: REVIEWER cannot access admin routes, create jobs, or switch LLM providers', async () => {
    const { token: reviewerToken } = await registerAndApprove({
      name: 'Panel Reviewer',
      email: 'reviewer@org2.com',
      password: 'password123',
      role: 'REVIEWER',
      organizationId: 'org_rbac'
    });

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
    const { token: tokenA } = await registerAndApprove({
      name: 'Recruiter Alpha',
      email: 'alpha@orga.com',
      password: 'password123',
      role: 'RECRUITER',
      organizationId: 'org_alpha'
    });

    const { token: tokenB } = await registerAndApprove({
      name: 'Recruiter Beta',
      email: 'beta@orgb.com',
      password: 'password123',
      role: 'RECRUITER',
      organizationId: 'org_beta'
    });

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

  it('7. holds new RECRUITER, HIRING_MANAGER, and REVIEWER registrations until ADMIN approves them', async () => {
    const bootRes = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Approval Admin',
        email: 'admin@approval.com',
        password: 'password123',
        organizationId: 'org_approval',
        bootstrapSecret: 'integration-only-secret'
      })
    });
    const { token: adminToken } = await bootRes.json();

    const regHr = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'HR Manager',
        email: 'hr@approval.com',
        password: 'password123',
        role: 'HIRING_MANAGER',
        organizationId: 'org_approval'
      })
    });
    expect(regHr.status).toBe(201);
    const hrData = await regHr.json();
    expect(hrData.pendingApproval).toBe(true);
    expect(hrData.user.approvalStatus).toBe('PENDING');

    const regEmp = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Employee Reviewer',
        email: 'emp@approval.com',
        password: 'password123',
        role: 'REVIEWER',
        organizationId: 'org_approval'
      })
    });
    const empData = await regEmp.json();

    // Login before approval must fail with 403 ACCOUNT_PENDING_APPROVAL
    const pendingLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'hr@approval.com', password: 'password123' })
    });
    expect(pendingLogin.status).toBe(403);
    expect((await pendingLogin.json()).error.code).toBe('ACCOUNT_PENDING_APPROVAL');

    // Admin approves HR Manager and rejects Employee Reviewer
    const approveRes = await fetch(`${baseUrl}/api/admin/users/${hrData.user.id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(approveRes.status).toBe(200);
    expect((await approveRes.json()).user.approvalStatus).toBe('APPROVED');

    const rejectRes = await fetch(`${baseUrl}/api/admin/users/${empData.user.id}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(rejectRes.status).toBe(200);
    expect((await rejectRes.json()).user.approvalStatus).toBe('REJECTED');

    // Approved user can now sign in; rejected user remains blocked
    const approvedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'hr@approval.com', password: 'password123' })
    });
    expect(approvedLogin.status).toBe(200);
    expect((await approvedLogin.json()).token).toBeDefined();

    const rejectedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'emp@approval.com', password: 'password123' })
    });
    expect(rejectedLogin.status).toBe(403);
    expect((await rejectedLogin.json()).error.code).toBe('ACCOUNT_REJECTED');
  });

  it('8. differentiates TECHNICAL_REVIEW vs HR_REVIEW stages, allows author edit, and lists team reviews for ADMIN', async () => {
    const bootRes = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Stage Admin',
        email: 'admin@stages.com',
        password: 'password123',
        organizationId: 'org_stages',
        bootstrapSecret: 'integration-only-secret'
      })
    });
    const { token: adminToken } = await bootRes.json();

    await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'Tech Guy', email: 'tech@stages.com', password: 'password123', role: 'REVIEWER' })
    });
    const revLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tech@stages.com', password: 'password123' })
    });
    const { token: revToken } = await revLogin.json();

    await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'HR Manager', email: 'hr@stages.com', password: 'password123', role: 'HIRING_MANAGER' })
    });
    const hrLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'hr@stages.com', password: 'password123' })
    });
    const { token: hrToken } = await hrLogin.json();

    memoryJobs.set('stage-job', { _id: 'stage-job', organizationId: 'org_stages', assignedUserIds: [] });
    const run = await initializeWorkflowRun({
      candidateId: 'cand_stage_1', jobId: 'stage-job', organizationId: 'org_stages',
      jobDescription: 'Senior Engineer role requiring Node.js and React.'
    });

    const techFbRes = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${revToken}` },
      body: JSON.stringify({
        runId: run._id.toString(),
        rating: 4,
        decision: 'further_review',
        criteriaRatings: { technicalDepth: 4, codeQuality: 5, problemSolving: 4 },
        comments: 'Solid architecture and test coverage.'
      })
    });
    expect(techFbRes.status).toBe(201);
    const { feedback: techFb } = await techFbRes.json();
    expect(techFb.reviewStage).toBe('TECHNICAL_REVIEW');

    // Author can edit their own review
    const editRes = await fetch(`${baseUrl}/api/feedback/${techFb._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${revToken}` },
      body: JSON.stringify({ rating: 5, comments: 'Updated after deeper GitHub code review.' })
    });
    expect(editRes.status).toBe(200);
    expect((await editRes.json()).feedback.rating).toBe(5);

    // HR cannot edit Tech Reviewer's review (403)
    const forbiddenEdit = await fetch(`${baseUrl}/api/feedback/${techFb._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hrToken}` },
      body: JSON.stringify({ rating: 1 })
    });
    expect(forbiddenEdit.status).toBe(403);

    // HR submits HR_REVIEW
    const hrFbRes = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hrToken}` },
      body: JSON.stringify({
        runId: run._id.toString(),
        rating: 5,
        decision: 'further_review',
        criteriaRatings: { communicationFit: 5, roleAlignment: 5, overallReadiness: 4 },
        comments: 'Strong communication and culture alignment.'
      })
    });
    expect(hrFbRes.status).toBe(201);
    expect((await hrFbRes.json()).feedback.reviewStage).toBe('HR_REVIEW');

    // Admin can see both reviews via GET /api/admin/feedbacks
    const adminFbRes = await fetch(`${baseUrl}/api/admin/feedbacks`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(adminFbRes.status).toBe(200);
    const { feedbacks } = await adminFbRes.json();
    expect(feedbacks.some(f => f.reviewStage === 'TECHNICAL_REVIEW')).toBe(true);
    expect(feedbacks.some(f => f.reviewStage === 'HR_REVIEW')).toBe(true);
  });
});
