import { Router, Response } from 'express';
import protect, { AuthRequest } from '../middleware/authMiddleware';
import { buildUsageView } from '../services/usageService';

const router = Router();

// @desc    Current plan, usage and limits for the signed-in user
// @route   GET /api/usage
router.get('/', protect, async (req: AuthRequest, res: Response) => {
  try {
    res.json({ success: true, ...(await buildUsageView(req.user!)) });
  } catch (error) {
    console.error('Usage error:', error);
    res.status(500).json({ message: 'Could not load usage.' });
  }
});

export default router;
