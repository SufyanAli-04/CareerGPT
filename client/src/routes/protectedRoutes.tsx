import type { RouteConfigItem } from './routeTypes';

import MainLayout from '../components/Layout/MainLayout';
import Dashboard from '../pages/Dashboard';
import Resume from '../pages/Resume';
import Jobs from '../pages/Jobs';
import Chatbot from '../pages/Chatbot';
import Interview from '../pages/Interview';
import Roadmap from '../pages/Roadmap';
import Notes from '../pages/Notes';
import HowItWorks from '../pages/HowItWorks';
import Profile from '../pages/Profile';
import Onboarding from '../pages/Onboarding';
import AdminDashboard from '../pages/Admin/AdminDashboard';
import AdminUsers from '../pages/Admin/AdminUsers';
import AdminJobs from '../pages/Admin/AdminJobs';
import AdminBookings from '../pages/Admin/AdminBookings';

export const protectedRouteConfig: RouteConfigItem[] = [
  { path: '/dashboard', element: <Dashboard /> },
  { path: '/resume', element: <Resume /> },
  { path: '/jobs', element: <Jobs /> },
  { path: '/chatbot', element: <Chatbot /> },
  { path: '/interview', element: <Interview /> },
  { path: '/roadmap', element: <Roadmap /> },
  { path: '/notes', element: <Notes /> },
  { path: '/how-it-works', element: <MainLayout><HowItWorks /></MainLayout> },
  { path: '/profile', element: <Profile /> },
  { path: '/settings', element: <Profile /> },
  { path: '/onboarding', element: <Onboarding /> },
  { path: '/admin/dashboard', element: <MainLayout><AdminDashboard /></MainLayout> },
  { path: '/admin/users', element: <MainLayout><AdminUsers /></MainLayout> },
  { path: '/admin/jobs', element: <MainLayout><AdminJobs /></MainLayout> },
  { path: '/admin/bookings', element: <MainLayout><AdminBookings /></MainLayout> },
];
