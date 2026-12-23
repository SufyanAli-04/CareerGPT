import type { RouteConfigItem } from './routeTypes';

import { lazy } from 'react';
import MainLayout from '../components/Layout/MainLayout';
import Dashboard from '../pages/Dashboard';
import AdminOnly from './AdminOnly';

// Everything except the dashboard (the landing spot after login) is split into its own chunk.
const loaders = {
  resume: () => import('../pages/Resume'),
  jobs: () => import('../pages/Jobs'),
  chatbot: () => import('../pages/Chatbot'),
  interview: () => import('../pages/Interview'),
  roadmap: () => import('../pages/Roadmap'),
  notes: () => import('../pages/Notes'),
  profile: () => import('../pages/Profile'),
};

/** Fetch every tool page's code in the background (called once, when the app shell is idle). */
export const preloadAppPages = () => { Object.values(loaders).forEach((load) => { void load(); }); };

const Resume = lazy(loaders.resume);
const Jobs = lazy(loaders.jobs);
const Chatbot = lazy(loaders.chatbot);
const Interview = lazy(loaders.interview);
const Roadmap = lazy(loaders.roadmap);
const Notes = lazy(loaders.notes);
const Profile = lazy(loaders.profile);
const HowItWorks = lazy(() => import('../pages/HowItWorks'));
const Onboarding = lazy(() => import('../pages/Onboarding'));
const AdminDashboard = lazy(() => import('../pages/Admin/AdminDashboard'));
const AdminUsers = lazy(() => import('../pages/Admin/AdminUsers'));
const AdminJobs = lazy(() => import('../pages/Admin/AdminJobs'));
const AdminBookings = lazy(() => import('../pages/Admin/AdminBookings'));
const AdminAccount = lazy(() => import('../pages/Admin/AdminAccount'));

/** Rendered inside the persistent AppLayout (one sidebar, content-only swaps). */
export const appLayoutRouteConfig: RouteConfigItem[] = [
  { path: '/resume', element: <Resume /> },
  { path: '/jobs', element: <Jobs /> },
  { path: '/chatbot', element: <Chatbot /> },
  { path: '/interview', element: <Interview /> },
  { path: '/roadmap', element: <Roadmap /> },
  { path: '/notes', element: <Notes /> },
  { path: '/profile', element: <Profile /> },
  { path: '/settings', element: <Profile /> },
  { path: '/admin/dashboard', element: <AdminOnly><AdminDashboard /></AdminOnly> },
  { path: '/admin/users', element: <AdminOnly><AdminUsers /></AdminOnly> },
  { path: '/admin/jobs', element: <AdminOnly><AdminJobs /></AdminOnly> },
  { path: '/admin/bookings', element: <AdminOnly><AdminBookings /></AdminOnly> },
  { path: '/admin/account', element: <AdminOnly><AdminAccount /></AdminOnly> },
];

export const protectedRouteConfig: RouteConfigItem[] = [
  { path: '/dashboard', element: <Dashboard /> },
  { path: '/how-it-works', element: <MainLayout><HowItWorks /></MainLayout> },
  { path: '/onboarding', element: <Onboarding /> },
];
