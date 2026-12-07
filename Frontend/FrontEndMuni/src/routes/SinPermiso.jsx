// SinPermiso.jsx
import { useLocation, useNavigate } from 'react-router-dom';

const SinPermiso = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  // Coming from a protected page (e.g. the link of an email): the login returns there
  const desde = state?.desde;

  const handleGoToLogin = () => {
    navigate('/', { state: desde ? { desde } : undefined });
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md text-center">
        <p className="text-gray-700 mb-6">
          {desde ? 'Inicia sesión para ver esta página.' : 'No tienes permisos para acceder a esta página'}
        </p>
        <button
          onClick={handleGoToLogin}
          className="btn btn-primario"
        >
          Ir al Login
        </button>
      </div>
    </div>
  );
};

export default SinPermiso;
