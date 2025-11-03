import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('concursos');
  
  // Sample contests data - same as what users see
  const [concursos, setConcursos] = useState([
    {
      id: 1,
      name: "Programa Apoyo de Organizaciones Culturales",
      fechaApertura: "27-10-2025 16:00",
      fechaCierre: "21-11-2025 15:00",
      status: "active"
    },
    {
      id: 2, 
      name: "Fondo de la Música - Asistencia a Mercados FOCO 2026",
      fechaApertura: "13-10-2025 15:00",
      fechaCierre: "12-11-2025 15:00",
      status: "active"
    }
  ]);

  const handleCrearConcurso = () => {
    // Navigate to create contest form
    console.log("Crear nuevo concurso");
  };

  const handleEditConcurso = (concursoId) => {
    console.log("Editar concurso:", concursoId);
  };

  const handleDeleteConcurso = (concursoId) => {
    if (window.confirm("¿Estás seguro de eliminar este concurso?")) {
      setConcursos(concursos.filter(c => c.id !== concursoId));
    }
  };

  const handleViewStats = (concursoId) => {
    console.log("Ver estadísticas:", concursoId);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminUser');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="mb-8">
          {/* Logo and title with Salir button on the right */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="../images/cnca-footer.jpg"
                alt="Logo"
                className="h-auto w-auto"
              />
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">
                  Subsecretaría de las Culturas y las Artes
                </h1>
                <p className="text-sm text-gray-600">
                  Ministerio de las Culturas, las Artes y el Patrimonio
                </p>
                <p className="text-sm text-gray-600">
                  Panel de Administración
                </p>
              </div>
            </div>
            
            {/* Salir button on the right side */}
            <button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
            >
              Salir
            </button>
          </div>
          
          {/* Navigation Tabs */}
          <div className="flex justify-center space-x-8 border-b border-gray-200 pb-4">
            <button 
              className={`font-medium pb-2 ${
                activeTab === 'concursos' 
                  ? 'text-blue-600 border-b-2 border-blue-600' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
              onClick={() => setActiveTab('concursos')}
            >
              Concursos
            </button>
            <button 
              className={`font-medium pb-2 ${
                activeTab === 'postulaciones' 
                  ? 'text-blue-600 border-b-2 border-blue-600' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
              onClick={() => setActiveTab('postulaciones')}
            >
              Postulaciones
            </button>
            <button 
              className={`font-medium pb-2 ${
                activeTab === 'crear-admin' 
                  ? 'text-blue-600 border-b-2 border-blue-600' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
              onClick={() => setActiveTab('crear-admin')}
            >
              Crear Admin
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          
          {/* CONCURSOS TAB */}
          {activeTab === 'concursos' && (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-800">Concursos Disponibles</h2>
                <button
                  onClick={handleCrearConcurso}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
                >
                  Crear Concurso
                </button>
              </div>

              {/* Concursos List */}
              <div className="space-y-4">
                {concursos.map(concurso => (
                  <div key={concurso.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                    <div className="flex justify-between items-center">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-800">{concurso.name}</h3>
                        <div className="flex space-x-4 text-sm text-gray-600 mt-1">
                          <span>Apertura: {concurso.fechaApertura}</span>
                          <span>Cierre: {concurso.fechaCierre}</span>
                          <span className={`px-2 py-1 rounded ${
                            concurso.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100'
                          }`}>
                            {concurso.status === 'active' ? 'Activo' : 'Inactivo'}
                          </span>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleEditConcurso(concurso.id)}
                          className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => handleViewStats(concurso.id)}
                          className="bg-purple-500 hover:bg-purple-600 text-white px-3 py-1 rounded text-sm"
                        >
                          Stats
                        </button>
                        <button
                          onClick={() => handleDeleteConcurso(concurso.id)}
                          className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* POSTULACIONES TAB */}
          {activeTab === 'postulaciones' && (
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-6">Postulaciones</h2>
              <p className="text-gray-600 text-center py-8">Funcionalidad en desarrollo...</p>
            </div>
          )}

          {/* CREAR ADMIN TAB */}
          {activeTab === 'crear-admin' && (
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-6">Crear Administrador</h2>
              <p className="text-gray-600 text-center py-8">Funcionalidad en desarrollo...</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-600">
            <div className="flex justify-center mb-4">
              <img
                src="../images/cnca-top.png"
                alt="Logo"
                className="h-6 w-auto"
              />
            </div>
            <p className="font-semibold mb-2">
              Ministerio de las Culturas, las Artes y el Patrimonio
            </p>
            <p className="mb-2">Gobierno de Chile</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default AdminDashboard;