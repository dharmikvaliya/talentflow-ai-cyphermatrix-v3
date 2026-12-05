import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import PDFDocument from 'pdfkit';
import skillsAgent from '../agents/skillsAnalysis.agent.js';
import * as integrityService from '../services/resumeIntegrity.service.js';
import { executeRecruitmentWorkflow, initializeWorkflowRun } from '../workflows/recruitment.workflow.js';
import app from '../app.js';
import { calculateDeterministicScore, estimateCandidateExperience } from '../config/scoringRubric.js';
import { verifyRepository } from '../services/repositoryEvidence.service.js';
import { TRIAL_SAMPLE_DATA } from '../controllers/runs.controller.js';

const work = { role: 'Developer', startDate: '2015', endDate: '2023' };
const placement = { role: 'Intern', startDate: 'Jan 2014', endDate: 'Jun 2014' };
const req = [{ requirement: 'React', type: 'required', status: 'match' }];
const score = experience => calculateDeterministicScore({ requirementMatches: req, jobDescription: 'Senior React developer',
  profile: { experience, projects: [{ name: 'Garden plan' }, { name: 'Sketchbook' }] } });

it('holds empty extraction, skips absent preferred requirements, and scores only project evidence', () => {
  expect(calculateDeterministicScore({ jobDescription: 'Senior engineer' })).toMatchObject({ totalScore: null, status: 'insufficient_evidence' });
  expect(score([work])).toMatchObject({ applicableWeight: 85, breakdown: [
    { earned: 40 }, { earned: null, status: 'not_applicable' }, { earned: 20 }, { earned: 0 }, { earned: 0 }
  ] });
  expect(score([work, placement, work]).totalScore).toBe(score([work]).totalScore);
  expect(estimateCandidateExperience({ experience: [work, placement, work] })).toMatchObject({ totalYears: 8, internshipMonths: 6 });
  expect(estimateCandidateExperience({ experience: [
    { role: 'Engineer', startDate: 'Jan 2020', endDate: 'Jun 2020' },
    { role: 'Engineer', startDate: '2020-07', endDate: '2020-12' }
  ] }).totalYears).toBe(1);
  expect(calculateDeterministicScore({ requirementMatches: req, jobRequirements: { required: ['React'], preferred: ['Rust'] } }).totalScore).toBeNull();
});

it('records a README passage for an actual resume claim and preserves an unavailable finding', async () => {
  const claim = 'Built a React dashboard for tracking orders.';
  const input = { repositoryUrl: 'https://github.com/example/dashboard', rawText: claim,
    profile: { projects: [{ name: 'Dashboard', description: claim }] } };
  const fetcher = vi.fn(async () => Response.json({ path: 'README.md', encoding: 'base64', sha: 'blob-sha',
    content: Buffer.from('# Dashboard\n' + claim).toString('base64') }));
  const supported = await verifyRepository(input, fetcher);
  expect(supported).toMatchObject({ status: 'supported', claims: [{ claim, file: 'README.md', line: 2, passage: claim, blobSha: 'blob-sha' }] });
  expect(Date.parse(supported.checkedAt)).toBeGreaterThan(0);
  expect(fetcher.mock.calls[0][0]).toBe('https://api.github.com/repos/example/dashboard/readme');
  const unavailable = await verifyRepository(input, async () => new Response('', { status: 404 }));
  expect(unavailable).toMatchObject({ status: 'unverified', claims: [{ status: 'unverified', claim }] });
  expect((await verifyRepository({ ...input, repositoryUrl: 'https://example.org/dashboard' }, fetcher)).status).toBe('unverified');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('reports failed integrity and extraction independently and withholds final questions and recommendation', async () => {
  const skills = vi.spyOn(skillsAgent, 'run').mockRejectedValue(new Error('Extraction unavailable'));
  const integrity = vi.spyOn(integrityService, 'analyzeResumeIntegrity').mockImplementation(() => { throw new Error('Integrity unavailable'); });
  try {
    const jd = 'Required: React development.';
    const run = await initializeWorkflowRun({ candidateId: 'isolated-hold', jobDescription: jd });
    const completed = await executeRecruitmentWorkflow({ runId: run._id, jobDescription: jd, provider: 'mock',
      rawText: 'Casey Example\nSKILLS\nReact, casey@example.org\nPROJECTS\nDashboard' });
    expect(completed.stages.find(s => s.key === 'skillsAnalysis').status).toBe('failed');
    expect(completed.finalReport.scoreAndBreakdown).toMatchObject({ totalScore: null, status: 'insufficient_evidence' });
    expect(completed.finalReport.resumeIntegrity).toMatchObject({ reviewRequired: true, confidence: 0 });
    expect(completed.draftQuestions.length).toBeGreaterThan(0);
    expect(completed.draftQuestions.join(' ')).not.toMatch(/casey|@example/i);
    expect(completed.finalReport.interviewQuestions.technical).toEqual([]);
    expect(completed.finalReport.recommendation.recommendation).toBe('Pending evidence');
  } finally { skills.mockRestore(); integrity.mockRestore(); }
});

it('checks a dependency claim against a package manifest when the README is unavailable', async () => {
  const input = { repositoryUrl: 'https://github.com/example/dashboard', rawText: 'Uses React',
    profile: { projects: [{ name: 'Dashboard', description: 'Uses React' }] } };
  const mock = async url => url.endsWith('/readme') ? new Response('', { status: 404 })
    : Response.json({ path: 'package.json', sha: 'manifest-sha', encoding: 'base64',
      content: Buffer.from(JSON.stringify({ dependencies: { react: '^18.0.0' } }, null, 2)).toString('base64') });
  expect(await verifyRepository(input, mock)).toMatchObject({ status: 'supported', claims: [
    { claim: 'Uses React', file: 'package.json', passage: '"react": "^18.0.0"' }
  ] });
});

function pdf(text) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(new Blob(chunks, { type: 'application/pdf' })));
    doc.fontSize(10).text(text);
    doc.end();
  });
}

describe('signed-in recruiter workflow', () => {
  let server, base, recruiter, other, admin, colleague, job;
  const dbName = 'talentflow_test_' + randomUUID().replaceAll('-', '');
  const description = 'Senior engineer\nRequired qualifications:\n- React development';
  const credentials = email => ({ name: email.split('@')[0], email, password: 'fixture-password' });
  async function request(path, token, method = 'GET', body) {
    const multipart = body instanceof FormData;
    const headers = multipart ? {} : { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(base + path, { method, headers, body: multipart ? body : JSON.stringify(body) });
  }
  async function json(path, token, method, body) {
    const res = await request(path, token, method, body);
    const data = await res.json();
    expect(res.ok, JSON.stringify(data)).toBe(true);
    return data;
  }
  beforeAll(async () => {
    if (process.env.TEST_LOCAL_MONGO === '1') {
      await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3500 });
    }
    vi.stubEnv('ADMIN_BOOTSTRAP_SECRET', 'mentor-test-secret');
    vi.stubEnv('REQUIRE_AUTH', 'true');
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    base = 'http://127.0.0.1:' + server.address().port + '/api';
    admin = (await json('/auth/bootstrap-admin', null, 'POST', {
      ...credentials('admin@a.test'), organizationId: 'org_A', bootstrapSecret: 'mentor-test-secret'
    })).token;
    for (const email of ['recruiter@a.test', 'colleague@a.test']) {
      await json('/admin/users', admin, 'POST', { ...credentials(email), role: 'RECRUITER' });
    }
    recruiter = (await json('/auth/login', null, 'POST', credentials('recruiter@a.test'))).token;
    colleague = (await json('/auth/login', null, 'POST', credentials('colleague@a.test'))).token;
    const adminB = (await json('/auth/bootstrap-admin', null, 'POST', {
      ...credentials('admin@b.test'), organizationId: 'org_B', bootstrapSecret: 'mentor-test-secret'
    })).token;
    await json('/admin/users', adminB, 'POST', { ...credentials('other@b.test'), role: 'RECRUITER' });
    other = (await json('/auth/login', null, 'POST', credentials('other@b.test'))).token;
    job = (await json('/jobs', recruiter, 'POST', { title: 'Senior engineer', description })).job._id;
  });
  afterAll(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    if (mongoose.connection.name === dbName) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    vi.unstubAllEnvs();
  });

  async function upload(text, candidateId) {
    const form = new FormData();
    form.set('resume', await pdf(text), 'revision.pdf');
    form.set('jobId', job);
    if (candidateId) { form.set('candidateId', candidateId); form.set('strategy', 'new_version'); }
    return json('/candidates/upload', recruiter, 'POST', form);
  }
  async function waitForRun(id) {
    for (let i = 0; i < 60; i++) {
      const { run } = await json('/runs/' + id, recruiter);
      if (run.status === 'completed') return run;
      expect(run.status, JSON.stringify(run.stages.filter(s => s.error))).not.toBe('failed');
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error('Run did not complete');
  }
  async function start(uploaded, jobId = job) {
    const { runId } = await json('/runs', recruiter, 'POST', { candidateId: uploaded.candidateId,
      resumeVersionId: uploaded.versionId, jobId, jobDescription: description, provider: 'mock' });
    return waitForRun(runId);
  }
  const profile = run => run.stages.find(s => s.key === 'resumeParser').output;
  it('reopens three isolated PDFs, retries revision one, filters tenants and assignments, and persists shortlist and exports', async () => {
    let id;
    const uploads = [], runs = [];
    for (const label of ['Atlas','Beacon','Cedar']) {
      const uploaded = await upload('Alex Morgan\nEXPERIENCE\nEngineer | ' + label +
        ' (2015 - 2023)\n- Built React components for customers.\nPROJECTS\n' + label +
        ' Dashboard\n- Built React charts for ' + label + ' sales.\nSKILLS\nReact', id);
      id = uploaded.candidateId;
      uploads.push(uploaded);
      runs.push(await start(uploaded));
    }
    for (const [i, label] of ['Atlas','Beacon','Cedar'].entries()) {
      const { run } = await json('/runs/' + runs[i]._id, recruiter);
      expect(run).toMatchObject({ jobId: job, resumeVersionId: uploads[i].versionId, versionNumber: i + 1 });
      expect(profile(run).experience.map(e => e.company)).toEqual([label]);
      expect(profile(run).projects.map(p => p.name)).toEqual([label + ' Dashboard']);
    }
    const otherJob = (await json('/jobs', recruiter, 'POST', { title: 'Second requisition', description })).job._id;
    await start(uploads[2], otherJob);
    const first = runs[0]._id;
    await json('/runs/' + first + '/stages/resumeParser/retry', recruiter, 'POST');
    expect(profile(await waitForRun(first))).toEqual(profile(runs[0]));
    const versions = (await json('/candidates/' + id + '/versions', recruiter)).versions;
    expect(versions.map(v => v.parsedProfile.projects[0].name)).toEqual(['Cedar Dashboard','Beacon Dashboard','Atlas Dashboard']);
    expect((await json('/candidates/' + id, recruiter)).candidate.parsedProfile).toEqual(profile(runs[2]));
    const comparison = await json('/candidates/' + id + '/versions/1/compare/3', recruiter);
    expect(comparison.scoreComparison).toMatchObject({ jobId: job, scoreDelta: 0, version1Score: runs[0].finalReport.scoreAndBreakdown.totalScore, rubricVersion: 'v3.1' });
    const { user: secondRecruiter } = await json('/auth/me', other);
    const otherRun = await initializeWorkflowRun({ candidateId: 'second-tenant-candidate',
      organizationId: secondRecruiter.organizationId, jobDescription: description });
    expect((await request('/runs/' + otherRun._id, recruiter)).status).toBe(404);
    expect((await json('/runs/' + otherRun._id, other)).run.organizationId).toBe(secondRecruiter.organizationId);
    for (const token of [other, colleague]) {
      expect((await json('/runs', token)).runs.map(r => r._id)).toEqual(token === other ? [String(otherRun._id)] : []);
      expect((await json('/candidates', token)).candidates).toEqual([]);
      const foreignUpload = new FormData();
      foreignUpload.set('resume', await pdf('Separate revision with private job history'), 'new.pdf');
      foreignUpload.set('candidateId', id);
      expect((await request('/candidates/upload', token, 'POST', foreignUpload)).status).toBe(404);
      const blockedPaths = [
        ['/runs/' + first], ['/runs/' + first + '/export/json'], ['/runs/' + first + '/report.md'],
        ['/runs/' + first + '/review','PATCH',{ decision: 'approved' }], ['/runs/' + first + '/stages/scoring/retry','POST'],
        ['/candidates/' + id], ['/candidates/' + id + '/versions'], ['/candidates/' + id + '/versions/1/compare/3'],
        ['/candidates/compare?candidateA=' + id + '&candidateB=' + id],
        ['/candidates/' + id + '/notes','POST',{ content: 'Note' }], ['/feedback/run/' + first],
        ['/feedback','POST',{ runId: first, rating: 4, comments: 'Review' }],
        ['/runs','POST',{ candidateId: id, resumeVersionId: uploads[0].versionId, jobId: job, jobDescription: description }]
      ];
      for (const [path, method, body] of blockedPaths) expect((await request(path, token, method, body)).status, path).toBe(404);
    }
    await json('/runs/' + first + '/review', recruiter, 'PATCH', { decision: 'approved' });
    expect((await json('/runs', recruiter)).runs.find(r => r._id === first).shortlistStatus).toBe('shortlisted');
    expect((await json('/runs/' + first + '/export/json', recruiter)).candidateSummary.name).toContain('Alex Morgan');
    expect(await (await request('/runs/' + first + '/report.md', recruiter)).text()).toContain('Alex Morgan');
    expect((await request('/runs/' + first + '/export/json')).status).toBe(401);
  }, 60000);

  it('requires recorded authorized clearance before normal or feedback approval, without changing capability', async () => {
    const uploaded = await upload(TRIAL_SAMPLE_DATA.candidates[2].rawText);
    const run = await start(uploaded);
    expect(run.securityAssessment.status).toBe('BLOCKED');
    const path = '/runs/' + run._id;
    expect((await request(path + '/review', recruiter, 'PATCH', { decision: 'approved', notes: 'Approve' })).status).toBe(409);
    expect((await request('/feedback', recruiter, 'POST', { runId: run._id, rating: 4, comments: 'Reviewed', decision: 'shortlist' })).status).toBe(409);
    expect((await request(path + '/security-review', recruiter, 'POST', { reason: 'Reviewed' })).status).toBe(403);
    expect((await request(path + '/security-review', admin, 'POST', { reason: '  ' })).status).toBe(400);
    await json(path + '/security-review', admin, 'POST', { reason: 'Inspected the original attachment and the flagged passages.' });
    await json(path + '/review', recruiter, 'PATCH', { decision: 'approved' });
    expect((await json(path, recruiter)).run).toMatchObject({ shortlistStatus: 'shortlisted',
      securityReview: { reviewerName: 'admin' }, finalReport: { scoreAndBreakdown: run.finalReport.scoreAndBreakdown } });
  }, 20000);
});
