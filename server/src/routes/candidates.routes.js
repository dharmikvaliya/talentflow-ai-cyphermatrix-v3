import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import {
  uploadCandidate,
  getCandidateById,
  getCandidateVersions,
  compareCandidateVersions,
  compareCandidates,
  addCandidateNote
} from '../controllers/candidates.controller.js';

const router = Router();

// POST /api/candidates/upload - Multipart PDF upload with versioning support
router.post('/upload', upload.single('resume'), uploadCandidate);

// GET /api/candidates/compare - Head-to-head comparison between two candidates
router.get('/compare', compareCandidates);

// GET /api/candidates/:id/versions/:v1/compare/:v2 - Compare two versions of candidate
router.get('/:id/versions/:v1/compare/:v2', compareCandidateVersions);

// GET /api/candidates/:id/versions - List all versions for a candidate
router.get('/:id/versions', getCandidateVersions);

// POST /api/candidates/:id/notes - Add recruiter review note
router.post('/:id/notes', addCandidateNote);

// GET /api/candidates/:id - Get candidate details
router.get('/:id', getCandidateById);

export default router;
