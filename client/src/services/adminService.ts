import api from './api';

export type PlanId = 'free' | 'pro' | 'premium';

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
  userRole: 'Admin' | 'User' | 'Guest' | string;
  plan: PlanId;
  suspended: boolean;
  createdAt: string;
}

export interface UserQuery {
  search?: string;
  role?: string;
  status?: string;
  plan?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export const JOB_CATEGORIES = [
  'Engineering', 'Design', 'Data Science', 'Marketing', 'Finance', 'Operations', 'Product', 'Customer Support',
  'Web Development', 'AI / ML', 'Mobile Development',
] as const;
export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance'] as const;
export const EXPERIENCE_LEVELS = ['Entry level', 'Mid level', 'Senior', 'Lead'] as const;
export const CURRENCIES = ['USD', 'PKR', 'GBP', 'EUR', 'AED'] as const;

export interface JobListing {
  _id: string;
  title: string;
  company: string;
  location: string;
  category: string;
  skills: string[];
  description: string;
  requirements: string[];
  salary?: string;
  salaryLabel?: string;
  jobType?: string;
  experienceLevel?: string;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  applyUrl?: string;
  deadline?: string;
  status?: 'live' | 'draft';
  displayStatus?: 'live' | 'draft' | 'expired';
  createdAt: string;
}

export interface JobInput {
  title: string;
  company: string;
  location: string;
  category: string;
  skills: string;
  description: string;
  jobType: string;
  experienceLevel: string;
  salaryMin: string;
  salaryMax: string;
  currency: string;
  applyUrl: string;
  deadline: string;
  status: 'live' | 'draft';
}

export interface AdminBooking {
  _id: string;
  name: string;
  email: string;
  sessionType?: string;
  company?: string;
  businessSize?: string;
  challenges?: string;
  date: string;
  timeSlot: string;
  status: 'pending' | 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface ActivityEvent {
  type: 'signup' | 'resume' | 'booking' | 'upgrade' | 'job';
  name: string;
  text: string;
  at: string;
}

export interface DashboardStats {
  totalUsers: number;
  adminAccounts: number;
  activeUsers: number;
  premiumUsers: number;
  proUsers: number;
  premiumPlanUsers: number;
  demoRevenue: number;
  demoRunRate: number;
  demoEstimatedAccounts: number;
  totalResumes: number;
  totalJobMatches: number;
  totalInterviews: number;
  totalRoadmaps: number;
  dailySignups: { label: string; count: number }[];
  planMix: { free: number; pro: number; premium: number };
  attention: { pendingBookings: number; draftJobs: number; expiredJobs: number; suspendedUsers: number };
  jobs: { live: number; draft: number; expired: number; total: number };
  bookings: { pending: number; upcoming: number; completed: number; cancelled: number; total: number };
  features: { name: string; count: number }[];
}

export const adminService = {
  getDashboardStats: () => api.get<{ success: boolean; stats: DashboardStats }>('/admin/dashboard-stats'),
  getActivity: () => api.get<{ success: boolean; events: ActivityEvent[] }>('/admin/activity'),

  getUsers: (q: UserQuery = {}) => api.get('/admin/users', { params: q }),
  toggleSuspendUser: (id: string) => api.put(`/admin/users/${id}/suspend`),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),

  getJobListings: (q: { search?: string; category?: string; status?: string; page?: number; limit?: number } = {}) =>
    api.get('/admin/job-listings', { params: q }),
  addJobListing: (data: JobInput) => api.post('/admin/job-listings', data),
  editJobListing: (id: string, data: Partial<JobInput>) => api.put(`/admin/job-listings/${id}`, data),
  deleteJobListing: (id: string) => api.delete(`/admin/job-listings/${id}`),

  getAdminBookings: () => api.get<{ success: boolean; bookings: AdminBooking[] }>('/admin/bookings'),
  approveBooking: (id: string) => api.put(`/admin/bookings/${id}/approve`),
  completeBooking: (id: string) => api.put(`/admin/bookings/${id}/complete`),
  cancelBooking: (id: string) => api.put(`/admin/bookings/${id}/cancel`),
};
export default adminService;
