import { Navigate } from 'react-router-dom';
import type { RouteConfigItem } from './routeTypes';

import Login from '../pages/Login';
import Register from '../pages/Register';
import ForgotPassword from '../pages/ForgotPassword';

export const publicRouteConfig: RouteConfigItem[] = [
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Register /> },
  { path: '/sign-up', element: <Navigate to="/signup" replace /> },
  { path: '/register', element: <Navigate to="/signup" replace /> },
  { path: '/forgot-password', element: <ForgotPassword /> },
];
