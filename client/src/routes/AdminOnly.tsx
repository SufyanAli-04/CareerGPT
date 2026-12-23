import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Admin pages are only for admins. The server enforces this too; this just keeps everyone else off the screens. */
const AdminOnly: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  return user?.userRole === 'Admin' ? <>{children}</> : <Navigate to="/dashboard" replace />;
};

export default AdminOnly;
