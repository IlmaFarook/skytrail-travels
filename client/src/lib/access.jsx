import { Navigate, useLocation } from 'react-router-dom';

// only paths inside this site are used as a "go back to" address
export function safePath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : null;
}

export function homeFor(user) {
  return user.role === 'admin' ? '/admin' : '/';
}

export function LoginRedirect() {
  const location = useLocation();
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
