import { Router } from 'express';
import { createBooking, getBookedDates } from '../controllers/bookingController';
import { rateLimit } from '../middleware/rateLimit';

const router = Router();

// Public form, so cap it: otherwise anyone can fill the admin's booking list with junk.
router.post('/', rateLimit({ windowMs: 60 * 60 * 1000, max: 8, message: 'Too many booking requests from this network. Please try again later.' }), createBooking);
router.get('/booked-dates', getBookedDates);

export default router;
