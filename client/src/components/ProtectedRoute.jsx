/**
 * @file client/src/components/ProtectedRoute.jsx
 * @description Route guard verifying JWT authentication and optional RBAC
 * role membership before rendering restricted pages.
 */

import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Determine the default landing route for an authenticated user's role.
 *
 * @param {string} role - User role ('reporter' | 'coordinator' | 'responder').
 * @returns {string} Home path for the role.
 */
export function getDefaultRouteForRole(role) {
  if (role === 'coordinator') return '/coordinator';
  if (role === 'responder') return '/responder';
  return '/reporter';
}

/**
 * Wrap a route component to require authentication and optional role match.
 *
 * @param {{ children: React.ReactNode, roles?: string[] }} props - Component props.
 * @returns {JSX.Element} Protected child tree or redirect.
 */
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return children;
}
