import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import { scopedRun } from './runs.controller.js';
import { checkApproval } from '../services/access.service.js';
import { persistWorkflowRun } from '../workflows/recruitment.workflow.js';
import { memoryFeedbacks, recordAuditLog } from '../middleware/auth.js';
import { hasPermission, PERMISSIONS, ROLES } from '../config/permissions.js';

function resolveReviewStage(role) {
  if (role === ROLES.REVIEWER) return 'TECHNICAL_REVIEW';
  if (role === ROLES.HIRING_MANAGER) return 'HR_REVIEW';
  if (role === ROLES.ADMIN) return 'ADMIN_REVIEW';
  return 'RECRUITER_SCREEN';
}

export async function listFeedbackByRun(req, res, next) {
  try {
    const { runId } = req.params;
    const orgId = req.user.organizationId || 'org_default';

    const run = await scopedRun(req.user, runId);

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
    const { runId, rating, decision, comments, skillRatings, criteriaRatings } = req.body;
    if (!runId || !rating || !comments || String(comments).trim().length < 3) {
      return res.status(400).json({
        error: { code: 'INVALID_FEEDBACK', message: 'runId, rating (1-5), and written comments are required.' }
      });
    }

    const orgId = req.user.organizationId || 'org_default';
    const run = await scopedRun(req.user, runId);

    const candId = run.candidateId?._id?.toString() || run.candidateId?.toString() || 'unknown';
    const safeDecision = ['shortlist', 'further_review', 'reject'].includes(decision) ? decision : 'further_review';
    const reviewStage = resolveReviewStage(req.user.role);

    const canShortlist = hasPermission(req.user.role, PERMISSIONS.CANDIDATE_SHORTLIST);
    if (canShortlist && safeDecision === 'shortlist') checkApproval(run);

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
        reviewStage,
        rating: Math.min(5, Math.max(1, Number(rating))),
        criteriaRatings: criteriaRatings && typeof criteriaRatings === 'object' ? criteriaRatings : null,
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
        reviewStage,
        rating: Math.min(5, Math.max(1, Number(rating))),
        criteriaRatings: criteriaRatings && typeof criteriaRatings === 'object' ? criteriaRatings : null,
        decision: safeDecision,
        comments: String(comments).trim(),
        skillRatings: Array.isArray(skillRatings) ? skillRatings : [],
        createdAt: new Date().toISOString()
      };
      memoryFeedbacks.set(id, feedback);
    }

    // Update shortlist status on run if user has shortlist permission
    if (canShortlist) {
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

export async function updateFeedback(req, res, next) {
  try {
    const { id } = req.params;
    const { rating, decision, comments, criteriaRatings } = req.body;
    const orgId = req.user.organizationId || 'org_default';

    let feedback = null;
    if (mongoose.connection.readyState === 1) {
      feedback = await Feedback.findById(id);
    } else {
      feedback = memoryFeedbacks.get(id) || null;
    }

    if (!feedback || (feedback.organizationId || 'org_default') !== orgId) {
      return res.status(404).json({ error: { code: 'FEEDBACK_NOT_FOUND', message: 'Feedback not found.' } });
    }

    if (feedback.reviewerId !== req.user.id && req.user.role !== ROLES.ADMIN) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the author or an Admin can edit this review.' } });
    }

    const run = await scopedRun(req.user, feedback.runId);
    const safeDecision = ['shortlist', 'further_review', 'reject'].includes(decision) ? decision : feedback.decision;
    const canShortlist = hasPermission(req.user.role, PERMISSIONS.CANDIDATE_SHORTLIST);
    if (canShortlist && safeDecision === 'shortlist') checkApproval(run);

    if (rating !== undefined) feedback.rating = Math.min(5, Math.max(1, Number(rating)));
    if (decision !== undefined) feedback.decision = safeDecision;
    if (comments !== undefined && String(comments).trim().length >= 3) {
      feedback.comments = String(comments).trim();
    }
    if (criteriaRatings && typeof criteriaRatings === 'object') {
      feedback.criteriaRatings = criteriaRatings;
    }
    feedback.updatedAt = new Date().toISOString();

    if (mongoose.connection.readyState === 1 && typeof feedback.save === 'function') {
      await feedback.save();
    }

    if (canShortlist) {
      const mapDecision = { shortlist: 'shortlisted', further_review: 'further_review', reject: 'rejected' };
      run.shortlistStatus = mapDecision[safeDecision] || run.shortlistStatus;
      await persistWorkflowRun(run);
    }

    await recordAuditLog({
      organizationId: orgId,
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'FEEDBACK_UPDATED',
      resourceType: 'WorkflowRun',
      resourceId: feedback.runId,
      details: { feedbackId: id, rating: feedback.rating, decision: safeDecision },
      ipAddress: req.ip
    });

    return res.json({ feedback });
  } catch (err) {
    next(err);
  }
}
