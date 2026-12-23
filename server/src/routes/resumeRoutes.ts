import { Router } from 'express';
import { uploadResume, getResumes, getResumeById, matchJob, deleteResume, updateResumeSkills } from '../controllers/resumeController';
import protect from '../middleware/authMiddleware';
import upload from '../middleware/uploadMiddleware';
import { enforceQuota } from '../middleware/quota';
import { rejectBadId } from '../utils/validate';

const router = Router();
router.param('id', rejectBadId); // a malformed id is a clean 404, never a database error

router.use(protect); // All resume routes are protected

router.post('/upload', enforceQuota('resumeAnalyses'), upload.single('resume'), uploadResume);
router.post('/analyze', enforceQuota('resumeAnalyses'), upload.single('resume'), uploadResume); // alias used by frontend
router.get('/', getResumes);
router.put('/skills', updateResumeSkills);
router.get('/:id', getResumeById);
router.post('/:id/match', matchJob);
router.delete('/:id', deleteResume);

export default router;
