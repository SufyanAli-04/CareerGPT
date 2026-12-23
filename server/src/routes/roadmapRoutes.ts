import { Router } from 'express';
import { generateRoadmap, getRoadmaps, getRoadmapById, updateStepProgress, updateTaskProgress, deleteRoadmap } from '../controllers/roadmapController';
import protect from '../middleware/authMiddleware';
import { enforceQuota } from '../middleware/quota';
import { rejectBadId } from '../utils/validate';

const router = Router();
router.param('id', rejectBadId); // a malformed id is a clean 404, never a database error

router.use(protect); // All roadmap routes are protected

router.post('/generate', enforceQuota('roadmaps'), generateRoadmap);
router.get('/', getRoadmaps);
router.get('/user', getRoadmaps);
router.get('/:id', getRoadmapById);
router.patch('/:id/step/:stepIndex', updateStepProgress);
router.patch('/:id/step/:stepIndex/task/:taskIndex', updateTaskProgress);
router.delete('/:id', deleteRoadmap);

export default router;
