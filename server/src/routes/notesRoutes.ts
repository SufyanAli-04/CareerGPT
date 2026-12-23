import { Router } from 'express';
import { createNote, getNotes, getNoteById, updateNote, enhanceNote, deleteNote, analyzeNote } from '../controllers/notesController';
import protect from '../middleware/authMiddleware';
import { enforceQuota } from '../middleware/quota';
import { rejectBadId } from '../utils/validate';

const router = Router();
router.param('id', rejectBadId); // a malformed id is a clean 404, never a database error

router.use(protect); // All notes routes are protected

router.post('/', enforceQuota('notes'), createNote);
router.get('/', getNotes);
router.post('/analyze', analyzeNote); // Add analyze route
router.get('/:id', getNoteById);
router.put('/:id', updateNote);
router.post('/:id/enhance', enhanceNote);
router.delete('/:id', deleteNote);

export default router;
