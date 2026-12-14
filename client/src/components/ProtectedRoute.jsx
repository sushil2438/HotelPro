import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-secondary" aria-hidden="true" />
        <p className="mt-3 text-muted">Verifying your session...</p>
      </div>
    );
  }

  if (!user) {
    const loginPath = allowedRoles?.includes('ADMIN') && !allowedRoles?.includes('CUSTOMER')
      ? '/admin/login'
      : '/login';
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  return children;
}
