import { Router } from 'express';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { PERMISSIONS } from '../config/permissions.js';
import { listJobs, createJob, getJobById, updateJob } from '../controllers/jobs.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/', requirePermission(PERMISSIONS.JOB_VIEW), listJobs);
router.post('/', requirePermission(PERMISSIONS.JOB_CREATE), createJob);
router.get('/:id', requirePermission(PERMISSIONS.JOB_VIEW), getJobById);
router.patch('/:id', requirePermission(PERMISSIONS.JOB_EDIT), updateJob);

export default router;
