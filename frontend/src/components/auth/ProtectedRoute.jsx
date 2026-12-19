import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES, routeForRole } from '../../config/routes.js';
import { useEventHub } from '../../context/EventHubContext.jsx';

export default function ProtectedRoute({ allowedRoles = null, children }) {
  const { currentUser, isAuthenticated } = useEventHub();
  const location = useLocation();

  if (!isAuthenticated || !currentUser) {
    const nextUrl = `${location.pathname}${location.search || ''}`;
    return <Navigate to={`${ROUTES.auth}?next=${encodeURIComponent(nextUrl)}`} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={routeForRole(currentUser.role)} replace />;
  }

  if (
    location.pathname !== ROUTES.onboarding &&
    currentUser.role !== 'admin' &&
    !currentUser.onboardingCompleted
  ) {
    const nextUrl = `${location.pathname}${location.search || ''}`;
    return <Navigate to={`${ROUTES.onboarding}?next=${encodeURIComponent(nextUrl)}`} replace />;
  }

  return children;
}

