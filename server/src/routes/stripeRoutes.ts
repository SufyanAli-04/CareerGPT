import { Router } from 'express';
import { createCheckoutSession, verifyCheckoutSession, createPortalSession } from '../controllers/stripeController';
import protect from '../middleware/authMiddleware';

const router = Router();

// The webhook is mounted separately in index.ts because it needs the raw request body.
router.post('/create-checkout-session', protect, createCheckoutSession);
router.post('/verify-session', protect, verifyCheckoutSession);
router.post('/create-portal-session', protect, createPortalSession);

export default router;
