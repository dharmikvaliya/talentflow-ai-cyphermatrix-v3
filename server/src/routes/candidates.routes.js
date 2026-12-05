import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import { enforceAuthUnlessLegacyTest } from '../middleware/auth.js';
import { hasPermission, PERMISSIONS } from '../config/permissions.js';
import {
  listCandidates,
  uploadCandidate,
  getCandidateById,
  getCandidateVersions,
  compareCandidateVersions,
  compareCandidates,
  addCandidateNote
} from '../controllers/candidates.controller.js';

const router = Router();
router.use(enforceAuthUnlessLegacyTest);

const guardPerm = (perm) => (req, res, next) => {
  if (req.user && !hasPermission(req.user.role, perm)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: `Missing permission: ${perm}` } });
  }
  next();
};

// POST /api/candidates/upload - Multipart PDF upload with versioning support
router.post('/upload', guardPerm(PERMISSIONS.CANDIDATE_UPLOAD), upload.single('resume'), uploadCandidate);

// GET /api/candidates/compare - Head-to-head comparison between two candidates
router.get('/', guardPerm(PERMISSIONS.CANDIDATE_VIEW), listCandidates);
router.get('/compare', guardPerm(PERMISSIONS.CANDIDATE_VIEW), compareCandidates);

// GET /api/candidates/:id/versions/:v1/compare/:v2 - Compare two versions of candidate
router.get('/:id/versions/:v1/compare/:v2', guardPerm(PERMISSIONS.CANDIDATE_VIEW), compareCandidateVersions);

// GET /api/candidates/:id/versions - List all versions for a candidate
router.get('/:id/versions', guardPerm(PERMISSIONS.CANDIDATE_VIEW), getCandidateVersions);

// POST /api/candidates/:id/notes - Add recruiter review note
router.post('/:id/notes', guardPerm(PERMISSIONS.CANDIDATE_NOTES), addCandidateNote);

// GET /api/candidates/:id - Get candidate details
router.get('/:id', guardPerm(PERMISSIONS.CANDIDATE_VIEW), getCandidateById);

export default router;
