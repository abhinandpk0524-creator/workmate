import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRole, allowUnapproved = false }) {
  const { user, authReady } = useAuth();
  if (!authReady) return <div className="wm-screen-loader">Loading WorkMate…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRole && user.role !== allowedRole) {
    if (user.role === 'ADMIN' || user.is_staff) return <Navigate to="/admin/dashboard" replace />;
    return <Navigate to={user.role === 'WORKER' ? (user.verification_status === 'APPROVED' ? '/worker/dashboard' : '/worker/verification') : '/customer/dashboard'} replace />;
  }
  if (user.role === 'WORKER' && !allowUnapproved && user.verification_status !== 'APPROVED') return <Navigate to="/worker/verification" replace />;
  if (user.role === 'ADMIN' && allowedRole && allowedRole !== 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
  return <Outlet />;
}
