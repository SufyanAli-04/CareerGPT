import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import type { RouteConfigItem } from './routeTypes';

// Split per page: a visitor only downloads the page they open (the landing page stays in the main download).
const Login = lazy(() => import('../pages/Login'));
const Register = lazy(() => import('../pages/Register'));
const ForgotPassword = lazy(() => import('../pages/ForgotPassword'));
const ResetPassword = lazy(() => import('../pages/ResetPassword'));

export const publicRouteConfig: RouteConfigItem[] = [
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Register /> },
  { path: '/sign-up', element: <Navigate to="/signup" replace /> },
  { path: '/register', element: <Navigate to="/signup" replace /> },
  { path: '/forgot-password', element: <ForgotPassword /> },
  { path: '/reset-password', element: <ResetPassword /> },
];
