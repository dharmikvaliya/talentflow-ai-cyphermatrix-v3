import { Router } from 'express';
import {
  getTrialSampleData,
  createTrialRun,
  getTrialRun,
  downloadMarkdownReport,
  downloadJsonReport
} from '../controllers/runs.controller.js';
import { getRunById } from '../workflows/recruitment.workflow.js';

const router = Router();

const ensureTrialOnly = async (req, res, next) => {
  try {
    const run = await getRunById(req.params.id);
    if (!run) {
      return res.status(404).json({ error: { code: 'RUN_NOT_FOUND', message: 'Workflow run not found.' } });
    }
    if (!run.isTrial) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only trial runs are publicly accessible.' } });
    }
    req.trialRun = run;
    next();
  } catch (err) {
    next(err);
  }
};

// GET /api/trial/sample-data - Preloaded sandbox candidates and job descriptions
router.get('/sample-data', getTrialSampleData);

// POST /api/trial/run - Controlled sandbox trial analysis
router.post('/run', createTrialRun);

// GET /api/trial/runs/:id - Read trial run status & results
router.get('/runs/:id', getTrialRun);

// Trial report exports (strictly scoped to isTrial === true)
router.get('/runs/:id/report.md', ensureTrialOnly, downloadMarkdownReport);
router.get('/runs/:id/export/json', ensureTrialOnly, downloadJsonReport);

export default router;
