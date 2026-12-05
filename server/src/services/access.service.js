import mongoose from 'mongoose';
import Job from '../models/Job.js';
import { canAccessJob, memoryJobs } from '../middleware/auth.js';

export function httpError(statusCode, code, message) {
  return Object.assign(new Error(message), { statusCode, code, isPublic: true });
}

export function assertFound(record, resource) {
  if (!record) throw httpError(404, resource.toUpperCase() + '_NOT_FOUND', resource + ' not found.');
  return record;
}

export async function recordScope(user) {
  if (!user?.organizationId) throw httpError(401, 'UNAUTHORIZED', 'Sign in to view this record.');
  const org = user.organizationId;
  const jobs = mongoose.connection.readyState === 1
    ? await Job.find({ organizationId: org }).select('_id organizationId createdBy assignedUserIds').lean()
    : [...memoryJobs.values()];
  const ids = jobs.filter(job => canAccessJob(user, job)).map(job => String(job._id));
  const allowed = new Set(ids);
  const unassigned = ['ADMIN', 'RECRUITER'].includes(user.role);
  const orgFilter = org === 'org_default' ? { $in: [org, null] } : org;
  return {
    filter: { organizationId: orgFilter, isTrial: { $ne: true }, jobId: { $in: unassigned ? [...ids, null] : ids } },
    includes: record => !!record && !record.isTrial && (record.organizationId || 'org_default') === org &&
      (record.jobId ? allowed.has(String(record.jobId)) : unassigned)
  };
}

export async function assertAccess(user, record, resource) {
  const scope = await recordScope(user);
  return assertFound(scope.includes(record) && record, resource);
}

export function requiresClearance(run) {
  return Boolean(run.securityAssessment?.blocked || run.securityAssessment?.status === 'BLOCKED' ||
    run.resumeIntegrity?.flags?.some(flag => flag.code === 'INTEGRITY_ANALYSIS_UNAVAILABLE'));
}

export function checkApproval(run) {
  if (run.status !== 'completed') throw httpError(409, 'RUN_INCOMPLETE', 'Complete the evaluation before shortlisting.');
  if (requiresClearance(run) && !run.securityReview?.reviewerId) {
    throw httpError(409, 'REVIEW_REQUIRED', 'An authorized reviewer must record clearance before shortlisting.');
  }
}
