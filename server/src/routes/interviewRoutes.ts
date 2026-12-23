import { Router } from 'express';
import { generateQuestions, evaluateAnswer, getInterviews, getInterviewById, deleteInterview, endInterview } from '../controllers/interviewController';
import protect from '../middleware/authMiddleware';
import { enforceQuota } from '../middleware/quota';
import { rejectBadId } from '../utils/validate';

const router = Router();
router.param('id', rejectBadId); // a malformed id is a clean 404, never a database error

router.use(protect); // All interview routes are protected

router.post('/generate', enforceQuota('interviewSessions'), generateQuestions);
router.get('/', getInterviews);
router.get('/:id', getInterviewById);
router.post('/:id/evaluate', evaluateAnswer);
router.post('/:id/end', endInterview);
router.delete('/:id', deleteInterview);

export default router;
