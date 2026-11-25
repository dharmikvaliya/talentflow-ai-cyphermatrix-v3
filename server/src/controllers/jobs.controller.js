import mongoose from 'mongoose';
import Job from '../models/Job.js';
import { memoryJobs, canAccessJob, recordAuditLog } from '../middleware/auth.js';

export async function listJobs(req, res, next) {
  try {
    const orgId = req.user.organizationId || 'org_default';
    let jobs = [];

    if (mongoose.connection.readyState === 1) {
      jobs = await Job.find({ organizationId: orgId }).sort({ createdAt: -1 });
    } else {
      jobs = Array.from(memoryJobs.values())
        .filter(j => (j.organizationId || 'org_default') === orgId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    const accessibleJobs = jobs.filter(j => canAccessJob(req.user, j));
    return res.json({ jobs: accessibleJobs });
  } catch (err) {
    next(err);
  }
}

export async function createJob(req, res, next) {
  try {
    const { title, department, location, employmentType, description, assignedUserIds } = req.body;
    if (!title || !description || String(description).trim().length < 20) {
      return res.status(400).json({
        error: { code: 'INVALID_JOB', message: 'Job title and description (min 20 chars) are required.' }
      });
    }

    const orgId = req.user.organizationId || 'org_default';
    const assigned = Array.isArray(assignedUserIds) ? assignedUserIds : [req.user.id];

    let job;
    if (mongoose.connection.readyState === 1) {
      job = await Job.create({
        title: String(title).trim(),
        department: department || 'Engineering',
        location: location || 'Remote / Hybrid',
        employmentType: employmentType || 'Full-time',
        description: String(description).trim(),
        organizationId: orgId,
        createdBy: req.user.id,
        assignedUserIds: assigned
      });
    } else {
      const id = `mem_job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      job = {
        _id: id,
        title: String(title).trim(),
        department: department || 'Engineering',
        location: location || 'Remote / Hybrid',
        employmentType: employmentType || 'Full-time',
        description: String(description).trim(),
        status: 'open',
        organizationId: orgId,
        createdBy: req.user.id,
        assignedUserIds: assigned,
        createdAt: new Date().toISOString()
      };
      memoryJobs.set(id, job);
    }

    await recordAuditLog({
      organizationId: orgId,
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'JOB_CREATED',
      resourceType: 'Job',
      resourceId: job._id.toString(),
      details: { title: job.title },
      ipAddress: req.ip
    });

    return res.status(201).json({ job });
  } catch (err) {
    next(err);
  }
}

export async function getJobById(req, res, next) {
  try {
    const { id } = req.params;
    let job = null;
    if (mongoose.connection.readyState === 1 && mongoose.isValidObjectId(id)) {
      job = await Job.findById(id);
    } else {
      job = memoryJobs.get(id);
    }

    if (!job) {
      return res.status(404).json({ error: { code: 'JOB_NOT_FOUND', message: 'Job not found.' } });
    }
    if (!canAccessJob(req.user, job)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to this job.' } });
    }

    return res.json({ job });
  } catch (err) {
    next(err);
  }
}

export async function updateJob(req, res, next) {
  try {
    const { id } = req.params;
    let job = null;
    if (mongoose.connection.readyState === 1 && mongoose.isValidObjectId(id)) {
      job = await Job.findById(id);
    } else {
      job = memoryJobs.get(id);
    }

    if (!job) {
      return res.status(404).json({ error: { code: 'JOB_NOT_FOUND', message: 'Job not found.' } });
    }
    if (!canAccessJob(req.user, job)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to this job.' } });
    }

    const { title, department, location, status, description, assignedUserIds } = req.body;
    if (title) job.title = String(title).trim();
    if (department) job.department = department;
    if (location) job.location = location;
    if (status && ['open', 'paused', 'closed'].includes(status)) job.status = status;
    if (description) job.description = description;
    if (Array.isArray(assignedUserIds)) job.assignedUserIds = assignedUserIds;

    if (mongoose.connection.readyState === 1 && typeof job.save === 'function') {
      await job.save();
    }

    return res.json({ job });
  } catch (err) {
    next(err);
  }
}
