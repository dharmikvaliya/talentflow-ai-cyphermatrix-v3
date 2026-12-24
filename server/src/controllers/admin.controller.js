import mongoose from 'mongoose';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import Feedback from '../models/Feedback.js';
import WorkflowRun from '../models/WorkflowRun.js';
import { ROLES, ROLE_PERMISSIONS } from '../config/permissions.js';
import {
  hashPassword,
  findUserByEmail,
  findUserById,
  memoryUsers,
  memoryFeedbacks,
  memoryAuditLogs,
  recordAuditLog
} from '../middleware/auth.js';
import { memoryWorkflowRuns } from '../workflows/recruitment.workflow.js';
import { llmService } from '../services/llm.service.js';

function sanitizeAdminUser(u) {
  return {
    id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role,
    organizationId: u.organizationId || 'org_default',
    assignedJobIds: u.assignedJobIds || [],
    isActive: u.isActive !== false,
    approvalStatus: u.approvalStatus || (u.isActive === false ? 'PENDING' : 'APPROVED'),
    lastLoginAt: u.lastLoginAt || null,
    createdAt: u.createdAt
  };
}

export async function listUsers(req, res, next) {
  try {
    const orgId = req.user.organizationId || 'org_default';
    let users = [];

    if (mongoose.connection.readyState === 1) {
      users = await User.find({ organizationId: orgId }).sort({ createdAt: -1 });
    } else {
      users = Array.from(memoryUsers.values()).filter(
        u => (u.organizationId || 'org_default') === orgId
      );
    }

    return res.json({ users: users.map(sanitizeAdminUser) });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, email, password, role, assignedJobIds } = req.body;
    if (!name || !email || !password || String(password).length < 6) {
      return res.status(400).json({
        error: { code: 'INVALID_INPUT', message: 'Name, email, and password (min 6 chars) are required.' }
      });
    }

    const assignedRole = Object.values(ROLES).includes(role) ? role : ROLES.RECRUITER;
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({
        error: { code: 'EMAIL_EXISTS', message: 'Email already registered.' }
      });
    }

    const orgId = req.user.organizationId || 'org_default';
    const passwordHash = hashPassword(password);
    const jobIds = Array.isArray(assignedJobIds) ? assignedJobIds : [];

    let newUser;
    if (mongoose.connection.readyState === 1) {
      newUser = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash,
        role: assignedRole,
        organizationId: orgId,
        assignedJobIds: jobIds,
        isActive: true,
        approvalStatus: 'APPROVED'
      });
    } else {
      const id = `mem_user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      newUser = {
        _id: id,
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash,
        role: assignedRole,
        organizationId: orgId,
        assignedJobIds: jobIds,
        isActive: true,
        approvalStatus: 'APPROVED',
        createdAt: new Date().toISOString()
      };
      memoryUsers.set(id, newUser);
    }

    await recordAuditLog({
      organizationId: orgId,
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'ADMIN_USER_CREATED',
      resourceType: 'User',
      resourceId: newUser._id.toString(),
      details: { targetEmail: normalizedEmail, assignedRole },
      ipAddress: req.ip
    });

    return res.status(201).json({ user: sanitizeAdminUser(newUser) });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const targetUser = await findUserById(id);

    if (!targetUser) {
      return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found.' } });
    }
    if ((targetUser.organizationId || 'org_default') !== (req.user.organizationId || 'org_default')) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cross-organization access denied.' } });
    }

    const { role, isActive, assignedJobIds, name, approvalStatus } = req.body;
    if (name) targetUser.name = String(name).trim();
    if (role && Object.values(ROLES).includes(role)) targetUser.role = role;
    if (typeof isActive === 'boolean') {
      targetUser.isActive = isActive;
      if (isActive && targetUser.approvalStatus === 'PENDING') {
        targetUser.approvalStatus = 'APPROVED';
      }
    }
    if (['PENDING', 'APPROVED', 'REJECTED'].includes(approvalStatus)) {
      targetUser.approvalStatus = approvalStatus;
      targetUser.isActive = approvalStatus === 'APPROVED';
    }
    if (Array.isArray(assignedJobIds)) targetUser.assignedJobIds = assignedJobIds;

    if (mongoose.connection.readyState === 1 && typeof targetUser.save === 'function') {
      await targetUser.save();
    }

    await recordAuditLog({
      organizationId: req.user.organizationId || 'org_default',
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'ADMIN_USER_UPDATED',
      resourceType: 'User',
      resourceId: id,
      details: { role: targetUser.role, isActive: targetUser.isActive },
      ipAddress: req.ip
    });

    return res.json({ user: sanitizeAdminUser(targetUser) });
  } catch (err) {
    next(err);
  }
}

async function applyApprovalDecision(req, res, next, status) {
  try {
    const { id } = req.params;
    const targetUser = await findUserById(id);
    if (!targetUser) {
      return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found.' } });
    }
    if ((targetUser.organizationId || 'org_default') !== (req.user.organizationId || 'org_default')) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cross-organization access denied.' } });
    }

    targetUser.approvalStatus = status;
    targetUser.isActive = status === 'APPROVED';
    if (req.body?.role && Object.values(ROLES).includes(req.body.role)) {
      targetUser.role = req.body.role;
    }
    if (Array.isArray(req.body?.assignedJobIds)) {
      targetUser.assignedJobIds = req.body.assignedJobIds;
    }

    if (mongoose.connection.readyState === 1 && typeof targetUser.save === 'function') {
      await targetUser.save();
    }

    await recordAuditLog({
      organizationId: req.user.organizationId || 'org_default',
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: status === 'APPROVED' ? 'ADMIN_USER_APPROVED' : 'ADMIN_USER_REJECTED',
      resourceType: 'User',
      resourceId: id,
      details: { targetEmail: targetUser.email, role: targetUser.role, approvalStatus: status },
      ipAddress: req.ip
    });

    return res.json({ user: sanitizeAdminUser(targetUser) });
  } catch (err) {
    next(err);
  }
}

export function approveUser(req, res, next) {
  return applyApprovalDecision(req, res, next, 'APPROVED');
}

export function rejectUser(req, res, next) {
  return applyApprovalDecision(req, res, next, 'REJECTED');
}

export async function getRolesMatrix(req, res) {
  return res.json({
    roles: Object.values(ROLES),
    matrix: ROLE_PERMISSIONS
  });
}

export async function getAuditLogs(req, res, next) {
  try {
    const orgId = req.user.organizationId || 'org_default';
    let logs = [];

    if (mongoose.connection.readyState === 1) {
      logs = await AuditLog.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(100);
    } else {
      logs = memoryAuditLogs.filter(l => (l.organizationId || 'org_default') === orgId).slice(0, 100);
    }

    return res.json({ logs });
  } catch (err) {
    next(err);
  }
}

export async function getSystemMonitoring(req, res, next) {
  try {
    const orgId = req.user.organizationId || 'org_default';
    const isDbConnected = mongoose.connection.readyState === 1;

    let totalRuns = 0;
    let completedRuns = 0;
    let failedRuns = 0;
    let trialRuns = 0;

    if (isDbConnected) {
      totalRuns = await WorkflowRun.countDocuments({ organizationId: orgId });
      completedRuns = await WorkflowRun.countDocuments({ organizationId: orgId, status: 'completed' });
      failedRuns = await WorkflowRun.countDocuments({ organizationId: orgId, status: 'failed' });
      trialRuns = await WorkflowRun.countDocuments({ organizationId: orgId, isTrial: true });
    } else {
      const runs = Array.from(memoryWorkflowRuns.values()).filter(r => (r.organizationId || 'org_default') === orgId);
      totalRuns = runs.length;
      completedRuns = runs.filter(r => r.status === 'completed').length;
      failedRuns = runs.filter(r => r.status === 'failed').length;
      trialRuns = runs.filter(r => r.isTrial).length;
    }

    return res.json({
      monitoring: {
        databaseConnected: isDbConnected,
        databaseName: isDbConnected ? mongoose.connection.name : 'in-memory',
        activeProvider: llmService.provider,
        activeModel: llmService.modelName,
        isMock: llmService.isMock,
        parallelExecutionEnabled: process.env.PARALLEL_EXECUTION_ENABLED !== 'false',
        runs: { totalRuns, completedRuns, failedRuns, trialRuns }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getTrialSettings(req, res) {
  return res.json({
    trialSettings: {
      trialProvider: process.env.TRIAL_PROVIDER || 'mock',
      trialModel: process.env.TRIAL_MODEL || 'mock-deterministic',
      maxTrialRunsPerIp: parseInt(process.env.TRIAL_MAX_RUNS_PER_IP || '5', 10)
    }
  });
}

export async function updateTrialSettings(req, res, next) {
  try {
    const { maxTrialRunsPerIp, trialProvider, trialModel } = req.body;
    if (maxTrialRunsPerIp !== undefined) {
      process.env.TRIAL_MAX_RUNS_PER_IP = String(Math.max(1, parseInt(maxTrialRunsPerIp, 10) || 5));
    }
    if (trialProvider) {
      process.env.TRIAL_PROVIDER = String(trialProvider).trim();
    }
    if (trialModel !== undefined) {
      process.env.TRIAL_MODEL = String(trialModel).trim();
    }

    await recordAuditLog({
      organizationId: req.user.organizationId || 'org_default',
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'TRIAL_SETTINGS_UPDATED',
      resourceType: 'SystemSettings',
      details: {
        maxTrialRunsPerIp: process.env.TRIAL_MAX_RUNS_PER_IP,
        trialProvider: process.env.TRIAL_PROVIDER
      },
      ipAddress: req.ip
    });

    return res.json({
      trialSettings: {
        trialProvider: process.env.TRIAL_PROVIDER || 'mock',
        trialModel: process.env.TRIAL_MODEL || 'mock-deterministic',
        maxTrialRunsPerIp: parseInt(process.env.TRIAL_MAX_RUNS_PER_IP || '5', 10)
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllFeedbacks(req, res, next) {
  try {
    const orgId = req.user.organizationId || 'org_default';
    let feedbacks = [];
    if (mongoose.connection.readyState === 1) {
      feedbacks = await Feedback.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(100);
    } else {
      feedbacks = Array.from(memoryFeedbacks.values())
        .filter((f) => (f.organizationId || 'org_default') === orgId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 100);
    }
    return res.json({ feedbacks });
  } catch (err) {
    next(err);
  }
}
