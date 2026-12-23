import { Router } from 'express';
import protect, { admin } from '../middleware/authMiddleware';
import { rejectBadId } from '../utils/validate';
import {
  getDashboardStats,
  getGrowthAnalytics,
  getFeatureUsage,
  getUsers,
  toggleSuspendUser,
  deleteUser,
  getJobListings,
  addJobListing,
  editJobListing,
  deleteJobListing,
  getAdminBookings,
  cancelBooking,
  approveBooking,
  completeBooking,
  getActivity,
  getAuditLog,
} from '../controllers/adminController';

const router = Router();
router.param('id', rejectBadId); // a malformed id is a clean 404, never a database error

// Apply auth protection & admin role check globally to all admin routes
router.use(protect);
router.use(admin);

// Metrics
router.get('/dashboard-stats', getDashboardStats);
router.get('/growth-analytics', getGrowthAnalytics);
router.get('/feature-usage', getFeatureUsage);
router.get('/activity', getActivity);

// Users Management
router.get('/audit-log', getAuditLog);
router.get('/users', getUsers);
router.put('/users/:id/suspend', toggleSuspendUser);
router.delete('/users/:id', deleteUser);

// Self-Jobs DB Management (Job Listings)
router.get('/job-listings', getJobListings);
router.post('/job-listings', addJobListing);
router.put('/job-listings/:id', editJobListing);
router.delete('/job-listings/:id', deleteJobListing);

// Session Bookings Management
router.get('/bookings', getAdminBookings);
router.put('/bookings/:id/approve', approveBooking);
router.put('/bookings/:id/complete', completeBooking);
router.put('/bookings/:id/cancel', cancelBooking);

export default router;
