import { Router } from 'express';
import { register, bootstrapAdmin, login, getMe } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/bootstrap-admin', bootstrapAdmin);
router.post('/login', login);
router.get('/me', requireAuth, getMe);

export default router;
