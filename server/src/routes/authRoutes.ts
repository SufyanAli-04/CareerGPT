import { Router } from 'express';
import { register, login, getMe, updateProfile, forgotPassword, resetPassword, resetStatus } from '../controllers/authController';
import { rateLimit } from '../middleware/rateLimit';
import protect from '../middleware/authMiddleware';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.get('/reset-status', resetStatus);
router.post('/forgot-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many reset requests. Please try again in a few minutes.' }), forgotPassword);
router.post('/reset-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many attempts. Please try again in a few minutes.' }), resetPassword);
router.put('/profile', protect, updateProfile);

export default router;
