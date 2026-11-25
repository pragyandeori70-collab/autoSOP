import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { homePath, useAuthStore } from '../../store/authStore';
import type { UserRole } from '../../types';

interface Props {
  role?: UserRole;
}

/** Needs a signed-in user, and optionally one particular role. */
export const ProtectedRoute: React.FC<Props> = ({ role }) => {
  const { isAuthenticated, user, isLoading } = useAuthStore();

  if (isLoading) return <p className="muted" style={{ padding: 40 }}>Checking your sign-in…</p>;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homePath(user.role)} replace />;
  return <Outlet />;
};
