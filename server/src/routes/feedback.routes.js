import { Router } from 'express';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { PERMISSIONS } from '../config/permissions.js';
import { listFeedbackByRun, submitFeedback } from '../controllers/feedback.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/run/:runId', requirePermission(PERMISSIONS.FEEDBACK_VIEW), listFeedbackByRun);
router.post('/', requirePermission(PERMISSIONS.FEEDBACK_SUBMIT), submitFeedback);

export default router;
