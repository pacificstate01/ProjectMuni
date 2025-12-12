// ProtectedRoute.jsx - UPDATED VERSION
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/authContext';

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();
  
  console.log('ProtectedRoute - loading:', loading, 'isAuthenticated:', isAuthenticated);
  
  
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Cargando...</div>
      </div>
    );
  }
  

  if (!isAuthenticated) {
    console.log('Not authenticated');
    return <Navigate to="/sinpermiso" replace />;
  }
  
  console.log('Authenticated - rendering protected content');
  return <Outlet />;
};

export default ProtectedRoute;