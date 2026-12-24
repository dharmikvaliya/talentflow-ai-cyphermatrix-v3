import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../config/permissions.js';
import {
  listUsers,
  createUser,
  updateUser,
  approveUser,
  rejectUser,
  getRolesMatrix,
  getAuditLogs,
  listAllFeedbacks,
  getSystemMonitoring,
  getTrialSettings,
  updateTrialSettings
} from '../controllers/admin.controller.js';

const router = Router();

// Strictly ADMIN-only
router.use(requireAuth, requireRole(ROLES.ADMIN));

router.get('/users', listUsers);
router.post('/users', createUser);
router.patch('/users/:id', updateUser);
router.post('/users/:id/approve', approveUser);
router.post('/users/:id/reject', rejectUser);
router.get('/roles', getRolesMatrix);
router.get('/audit-logs', getAuditLogs);
router.get('/feedbacks', listAllFeedbacks);
router.get('/monitoring', getSystemMonitoring);
router.get('/trial-settings', getTrialSettings);
router.patch('/trial-settings', updateTrialSettings);

export default router;
