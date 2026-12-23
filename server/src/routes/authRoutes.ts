import { Router } from 'express';
import { register, login, guestLogin, getMe, updateProfile, changePassword, logoutAll, refresh, logout, forgotPassword, resetPassword, resetStatus } from '../controllers/authController';
import { rateLimit } from '../middleware/rateLimit';
import protect from '../middleware/authMiddleware';

const router = Router();

router.post('/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 30, message: 'Too many sign-up attempts. Please try again later.' }), register);
router.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 100, message: 'Too many sign-in attempts. Please try again in a few minutes.' }), login);
router.post('/guest', rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: 'Too many guest sessions. Please try again in a few minutes.' }), guestLogin);
router.get('/me', protect, getMe);
router.get('/reset-status', resetStatus);
router.post('/forgot-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many reset requests. Please try again in a few minutes.' }), forgotPassword);
router.post('/reset-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many attempts. Please try again in a few minutes.' }), resetPassword);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many attempts. Please try again in a few minutes.' }), changePassword);
router.post('/logout-all', protect, logoutAll);
router.post('/refresh', rateLimit({ windowMs: 15 * 60 * 1000, max: 120, message: 'Too many requests. Please try again in a few minutes.' }), refresh);
router.post('/logout', rateLimit({ windowMs: 15 * 60 * 1000, max: 120, message: 'Too many requests. Please try again in a few minutes.' }), logout);

export default router;
