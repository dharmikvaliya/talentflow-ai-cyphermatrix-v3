import { Router } from 'express';
import { getTrialSampleData, createTrialRun } from '../controllers/runs.controller.js';

const router = Router();

// GET /api/trial/sample-data - Preloaded sandbox candidates and job descriptions
router.get('/sample-data', getTrialSampleData);

// POST /api/trial/run - Controlled sandbox trial analysis
router.post('/run', createTrialRun);

export default router;
