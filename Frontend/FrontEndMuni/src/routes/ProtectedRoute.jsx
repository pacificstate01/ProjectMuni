import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { olvidarDestino, recordarDestino } from '../utils/destinoLogin';

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  useEffect(() => {
    // While the saved session is checked, remember this page: if the session expired,
    // services/api.js reloads the login page and the login returns here
    if (loading) recordarDestino(`${location.pathname}${location.search}`);
    else if (isAuthenticated) olvidarDestino();
  }, [loading, isAuthenticated, location.pathname, location.search]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600 mx-auto mb-4"></div>
          <p className="text-lg font-medium text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Remembers where the user was going (e.g. the link of an email) to return there after logging in
    return <Navigate to="/sinpermiso" replace state={{ desde: `${location.pathname}${location.search}` }} />;
  }
  
  return <Outlet />;
};

export default ProtectedRoute;