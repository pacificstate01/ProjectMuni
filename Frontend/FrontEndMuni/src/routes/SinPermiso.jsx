// SinPermiso.jsx
import { useNavigate } from 'react-router-dom';

const SinPermiso = () => {
  const navigate = useNavigate();

  const handleGoToLogin = () => {
    navigate('/');
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md text-center">
        <h1 className="text-2xl font-bold text-red-600 mb-4">¡Erai wajajaj! 👀</h1>
        <p className="text-gray-700 mb-6">No tienes permisos para acceder a esta página</p>
        <button 
          onClick={handleGoToLogin}
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
        >
          Ir al Login
        </button>
      </div>
    </div>
  );
};

export default SinPermiso;