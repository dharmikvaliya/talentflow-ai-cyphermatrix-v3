import { Router } from 'express';
import { validateBody, validateParams } from '../middleware/validate.js';
import { createRunSchema, retryStageSchema } from '../validators/requestSchemas.js';
import { enforceAuthUnlessLegacyTest } from '../middleware/auth.js';
import { hasPermission, PERMISSIONS } from '../config/permissions.js';
import {
  createRun,
  getRun,
  retryStage,
  downloadMarkdownReport,
  downloadJsonReport,
  recordSecurityReview,
  updateRunReview,
  listRuns
} from '../controllers/runs.controller.js';

const router = Router();
router.use(enforceAuthUnlessLegacyTest);

const guardPerm = (perm) => (req, res, next) => {
  if (req.user && !hasPermission(req.user.role, perm)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: `Missing permission: ${perm}` } });
  }
  next();
};

// GET /api/runs - List past runs
router.get('/', guardPerm(PERMISSIONS.CANDIDATE_VIEW), listRuns);

// POST /api/runs - Start workflow
router.post('/', guardPerm(PERMISSIONS.CANDIDATE_UPLOAD), validateBody(createRunSchema), createRun);

// GET /api/runs/:id - Get run details & stages
router.get('/:id', guardPerm(PERMISSIONS.CANDIDATE_VIEW), getRun);

// GET /api/runs/:id/report.md - Download Markdown report
router.get('/:id/report.md', guardPerm(PERMISSIONS.REPORT_EXPORT), downloadMarkdownReport);

// GET /api/runs/:id/export/markdown - Alternative export endpoint
router.get('/:id/export/markdown', guardPerm(PERMISSIONS.REPORT_EXPORT), downloadMarkdownReport);

// GET /api/runs/:id/export/json - Download JSON report
router.get('/:id/export/json', guardPerm(PERMISSIONS.REPORT_EXPORT), downloadJsonReport);

// PATCH /api/runs/:id/review - Recruiter human-in-the-loop review
router.post('/:id/security-review', guardPerm(PERMISSIONS.SECURITY_REVIEW), recordSecurityReview);
router.patch('/:id/review', guardPerm(PERMISSIONS.CANDIDATE_SHORTLIST), updateRunReview);

// POST /api/runs/:id/stages/:stageKey/retry - Retry failed stage
router.post('/:id/stages/:stageKey/retry', guardPerm(PERMISSIONS.CANDIDATE_UPLOAD), validateParams(retryStageSchema), retryStage);

export default router;
