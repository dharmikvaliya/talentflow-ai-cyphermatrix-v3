import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import { getRunById, persistWorkflowRun } from '../workflows/recruitment.workflow.js';
import { memoryFeedbacks, recordAuditLog } from '../middleware/auth.js';
import { hasPermission, PERMISSIONS } from '../config/permissions.js';

export async function listFeedbackByRun(req, res, next) {
  try {
    const { runId } = req.params;
    const orgId = req.user.organizationId || 'org_default';

    const run = await getRunById(runId);
    if (!run) {
      return res.status(404).json({ error: { code: 'RUN_NOT_FOUND', message: 'Workflow run not found.' } });
    }
    if ((run.organizationId || 'org_default') !== orgId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cross-organization access denied.' } });
    }

    let feedbacks = [];
    if (mongoose.connection.readyState === 1) {
      feedbacks = await Feedback.find({ runId, organizationId: orgId }).sort({ createdAt: -1 });
    } else {
      feedbacks = Array.from(memoryFeedbacks.values())
        .filter(f => f.runId === runId && (f.organizationId || 'org_default') === orgId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return res.json({ feedbacks });
  } catch (err) {
    next(err);
  }
}

export async function submitFeedback(req, res, next) {
  try {
    const { runId, rating, decision, comments, skillRatings } = req.body;
    if (!runId || !rating || !comments || String(comments).trim().length < 3) {
      return res.status(400).json({
        error: { code: 'INVALID_FEEDBACK', message: 'runId, rating (1-5), and written comments are required.' }
      });
    }

    const orgId = req.user.organizationId || 'org_default';
    const run = await getRunById(runId);
    if (!run) {
      return res.status(404).json({ error: { code: 'RUN_NOT_FOUND', message: 'Workflow run not found.' } });
    }
    if ((run.organizationId || 'org_default') !== orgId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cross-organization access denied.' } });
    }

    const candId = run.candidateId?._id?.toString() || run.candidateId?.toString() || 'unknown';
    const safeDecision = ['shortlist', 'further_review', 'reject'].includes(decision) ? decision : 'further_review';

    let feedback;
    if (mongoose.connection.readyState === 1) {
      feedback = await Feedback.create({
        runId,
        candidateId: candId,
        jobId: run.jobId || null,
        organizationId: orgId,
        reviewerId: req.user.id,
        reviewerName: req.user.name,
        reviewerRole: req.user.role,
        rating: Math.min(5, Math.max(1, Number(rating))),
        decision: safeDecision,
        comments: String(comments).trim(),
        skillRatings: Array.isArray(skillRatings) ? skillRatings : []
      });
    } else {
      const id = `mem_fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      feedback = {
        _id: id,
        runId,
        candidateId: candId,
        jobId: run.jobId || null,
        organizationId: orgId,
        reviewerId: req.user.id,
        reviewerName: req.user.name,
        reviewerRole: req.user.role,
        rating: Math.min(5, Math.max(1, Number(rating))),
        decision: safeDecision,
        comments: String(comments).trim(),
        skillRatings: Array.isArray(skillRatings) ? skillRatings : [],
        createdAt: new Date().toISOString()
      };
      memoryFeedbacks.set(id, feedback);
    }

    // Update shortlist status on run if user has shortlist permission
    if (hasPermission(req.user.role, PERMISSIONS.CANDIDATE_SHORTLIST)) {
      const mapDecision = {
        shortlist: 'shortlisted',
        further_review: 'further_review',
        reject: 'rejected'
      };
      run.shortlistStatus = mapDecision[safeDecision] || run.shortlistStatus;
      await persistWorkflowRun(run);
    }

    await recordAuditLog({
      organizationId: orgId,
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'FEEDBACK_SUBMITTED',
      resourceType: 'WorkflowRun',
      resourceId: runId,
      details: { rating: feedback.rating, decision: safeDecision },
      ipAddress: req.ip
    });

    return res.status(201).json({ feedback });
  } catch (err) {
    next(err);
  }
}
