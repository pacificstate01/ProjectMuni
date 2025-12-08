import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import api from '../../services/api';

const ListaPostulaciones = () => {
  const currentYear = new Date().getFullYear();
  const years = [currentYear, currentYear + 1];
  const navigate = useNavigate();
  
  const [concursos, setConcursos] = useState([]);
  const [misPostulaciones, setMisPostulaciones] = useState([]);
  const [activeTab, setActiveTab] = useState('concursos'); // ADDED: State for active tab
  const [filteredConcursos, setFilteredConcursos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [filters, setFilters] = useState({
    year: '',
    fondo: '',
    linea: '',
    modalidad: '',
    estado: '',
    searchText: ''
  });

  // Fetch data based on active tab
  useEffect(() => {
    if (activeTab === 'concursos') {
      fetchConcursos();
    } else if (activeTab === 'postulaciones') {
      fetchMisPostulaciones();
    }
  }, [activeTab]);

  // Apply filters whenever filters or concursos change
  useEffect(() => {
    if (activeTab === 'concursos') {
      applyFilters();
    }
  }, [filters, concursos]);

  const fetchConcursos = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/concursos/');
      
      let concursosList = [];
      
      if (Array.isArray(response.data)) {
        concursosList = response.data;
      } else if (response.data && Array.isArray(response.data.results)) {
        concursosList = response.data.results;
      } else if (response.data && typeof response.data === 'object') {
        console.warn('Unexpected response format:', response.data);
        concursosList = [];
      }
      
      const activeConcursos = concursosList.filter(concurso => 
        concurso && (concurso.estado === 'activo' || concurso.activo === true)
      );
      
      setConcursos(activeConcursos);
      setFilteredConcursos(activeConcursos);
      
    } catch (err) {
      console.error('Error fetching concursos:', err);
      setError('No se pudieron cargar los concursos. Intente nuevamente.');
      setConcursos([]);
      setFilteredConcursos([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchMisPostulaciones = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/postulaciones/');
      
      let postulacionesList = [];
      
      if (Array.isArray(response.data)) {
        postulacionesList = response.data;
      } else if (response.data && Array.isArray(response.data.results)) {
        postulacionesList = response.data.results;
      }
      
      setMisPostulaciones(postulacionesList);
      
    } catch (err) {
      console.error('Error fetching mis postulaciones:', err);
      setError('No se pudieron cargar tus postulaciones.');
      setMisPostulaciones([]);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...concursos];
    
    if (filters.fondo) {
      filtered = filtered.filter(concurso => 
        concurso.fondo && concurso.fondo.includes(filters.fondo)
      );
    }
    
    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();
      filtered = filtered.filter(concurso => 
        concurso.nombre.toLowerCase().includes(searchLower) ||
        (concurso.descripcion && concurso.descripcion.toLowerCase().includes(searchLower))
      );
    }
    
    setFilteredConcursos(filtered);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handlePostular = (concursoId) => {
    navigate(`/detalle-postulacion/${concursoId}`);
  };

  const handleNavigation = (path) => (e) => {
    e.preventDefault();
    navigate(path);
  };

  // Get unique fondos for filter dropdown
  const fondosUnicos = [...new Set(concursos.map(c => c.fondo).filter(Boolean))];

  // Status badge component
  const StatusBadge = ({ estado }) => {
    const config = {
      borrador: { color: 'bg-yellow-100 text-yellow-800', text: 'Borrador' },
      enviada: { color: 'bg-blue-100 text-blue-800', text: 'Enviada' },
      revisando: { color: 'bg-purple-100 text-purple-800', text: 'En Revisión' },
      aprobada: { color: 'bg-green-100 text-green-800', text: 'Aprobada' },
      rechazada: { color: 'bg-red-100 text-red-800', text: 'Rechazada' }
    };
    
    const statusConfig = config[estado] || config.borrador;
    
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}>
        {statusConfig.text}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="mb-8">
          {/* Logo and title side by side */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="./images/cnca-footer.jpg"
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
                  Sistemas de Postulaciones
                </p>
              </div>
            </div>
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
              Concursos Abiertos
            </button>
            <button 
              className={`font-medium pb-2 ${
                activeTab === 'postulaciones' 
                  ? 'text-blue-600 border-b-2 border-blue-600' 
                  : 'text-gray-500 hover:text-gray-700'
              }`}
              onClick={() => setActiveTab('postulaciones')}
            >
              Mis Postulaciones
            </button>
            <button 
              className="text-gray-500 hover:text-gray-700 font-medium"
              onClick={handleNavigation('/menu')}
            >
              Sistemas
            </button>
          </div>
        </div>

        {/* CONCURSOS TAB CONTENT */}
        {activeTab === 'concursos' && (
          <>
            {/* Search Filters - Only show for concursos tab */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Búsqueda de Concursos Abiertos
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                {/* Año Presupuestario */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Año Presupuestario
                  </label>
                  <select
                    value={filters.year}
                    onChange={(e) => handleFilterChange('year', e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Selección...</option>
                    {years.map(year => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Fondo */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fondo
                  </label>
                  <select
                    value={filters.fondo}
                    onChange={(e) => handleFilterChange('fondo', e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Todos los fondos</option>
                    {fondosUnicos.map(fondo => (
                      <option key={fondo} value={fondo}>
                        {fondo}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Línea */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Línea
                  </label>
                  <select
                    value={filters.linea}
                    onChange={(e) => handleFilterChange('linea', e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Selección...</option>
                  </select>
                </div>

                {/* Modalidad */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Modalidad
                  </label>
                  <select
                    value={filters.modalidad}
                    onChange={(e) => handleFilterChange('modalidad', e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Selección...</option>
                  </select>
                </div>
              </div>

              {/* Text Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Buscar por nombre o descripción
                </label>
                <input
                  type="text"
                  placeholder="Buscar concurso..."
                  value={filters.searchText}
                  onChange={(e) => handleFilterChange('searchText', e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              
              {/* Clear Filters Button */}
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setFilters({
                    year: '',
                    fondo: '',
                    linea: '',
                    modalidad: '',
                    estado: '',
                    searchText: ''
                  })}
                  className="text-sm text-gray-600 hover:text-gray-800 underline"
                >
                  Limpiar filtros
                </button>
              </div>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Cargando concursos...</p>
              </div>
            )}

            {/* Error State */}
            {error && !loading && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-red-700">{error}</p>
                <button
                  onClick={fetchConcursos}
                  className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
                >
                  Reintentar
                </button>
              </div>
            )}

            {/* Concursos Table */}
            {!loading && !error && (
              <>
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Nombre Concurso
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Fondo
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Fecha Apertura
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Fecha Cierre
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredConcursos.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="px-6 py-12 text-center text-gray-500">
                            {concursos.length === 0 
                              ? 'No hay concursos disponibles en este momento.' 
                              : 'No se encontraron concursos con los filtros aplicados.'}
                          </td>
                        </tr>
                      ) : (
                        filteredConcursos.map(concurso => (
                          <tr key={concurso.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4">
                              <div>
                                <div className="font-medium text-gray-900">{concurso.nombre}</div>
                                <div className="text-sm text-gray-500 mt-1 line-clamp-2">
                                  {concurso.descripcion}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                {concurso.fondo}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {new Date(concurso.fecha_apertura).toLocaleDateString()}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                new Date(concurso.fecha_cierre) < new Date()
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-green-100 text-green-800'
                              }`}>
                                {new Date(concurso.fecha_cierre).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <button
                                onClick={() => handlePostular(concurso.id)}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded transition-colors"
                              >
                                Postular
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Record Count */}
                <div className="mt-4 text-sm text-gray-600">
                  Mostrando <span className="font-semibold">{filteredConcursos.length}</span> de{' '}
                  <span className="font-semibold">{concursos.length}</span> concursos activos
                </div>
              </>
            )}
          </>
        )}

        {/* MIS POSTULACIONES TAB CONTENT */}
        {activeTab === 'postulaciones' && (
          <>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Mis Postulaciones</h2>
              <p className="text-gray-600">Aquí puedes ver el estado de todas tus postulaciones.</p>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Cargando tus postulaciones...</p>
              </div>
            )}

            {/* Error State */}
            {error && !loading && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-red-700">{error}</p>
                <button
                  onClick={fetchMisPostulaciones}
                  className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
                >
                  Reintentar
                </button>
              </div>
            )}

            {/* Postulaciones Table */}
            {!loading && !error && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Concurso
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Fondo
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Estado
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Fecha de Postulación
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Formularios
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {misPostulaciones.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                          No tienes postulaciones registradas.
                        </td>
                      </tr>
                    ) : (
                      misPostulaciones.map(postulacion => (
                        <tr key={postulacion.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <div>
                              <div className="font-medium text-gray-900">
                                {postulacion.concurso_nombre || 'Concurso'}
                              </div>
                              <div className="text-sm text-gray-500">
                                ID: {postulacion.id}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              {postulacion.concurso_fondo || postulacion.concurso?.fondo || 'N/A'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge estado={postulacion.estado} />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {postulacion.fecha_envio 
                              ? new Date(postulacion.fecha_envio).toLocaleDateString()
                              : postulacion.fecha_creacion
                                ? new Date(postulacion.fecha_creacion).toLocaleDateString()
                                : 'No enviada'
                            }
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex space-x-2">
                              <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${postulacion.form2a_completado ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                2A: {postulacion.form2a_completado ? '✓' : '✗'}
                              </span>
                              <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${postulacion.form2b_completado ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                2B: {postulacion.form2b_completado ? '✓' : '✗'}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {postulacion.estado === 'borrador' ? (
                              <button
                                onClick={() => navigate(`/detalle-postulacion/${postulacion.concurso?.id || postulacion.concurso}`)}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded transition-colors text-sm"
                              >
                                Continuar
                              </button>
                            ) : (
                              <button
                                onClick={() => navigate(`/detalle-postulacion/${postulacion.concurso?.id || postulacion.concurso}`)}
                                className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded transition-colors text-sm"
                              >
                                Ver
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Pagination - Only show if needed */}
        {(activeTab === 'concursos' && filteredConcursos.length > 10) && (
          <div className="flex justify-center items-center space-x-2 mt-6">
            <button className="px-3 py-1 border border-gray-300 rounded text-sm text-gray-600 hover:bg-gray-50">
              Inicio
            </button>
            <button className="px-3 py-1 border border-gray-300 rounded text-sm text-gray-600 hover:bg-gray-50">
              Anterior
            </button>
            <button className="px-3 py-1 border border-gray-300 rounded text-sm text-gray-600 hover:bg-gray-50">
              Siguiente
            </button>
            <button className="px-3 py-1 border border-gray-300 rounded text-sm text-gray-600 hover:bg-gray-50">
              Fin
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-600">
            <div className="flex justify-center mb-4">
              <img
                src="./images/cnca-top.png"
                alt="Logo"
                className="h-6 w-auto"
              />
            </div>
            <p className="font-semibold mb-2">
              Ministerio de las Culturas, las Artes y el Patrimonio
            </p>
            <p className="mb-2">Gobierno de Chile</p>
            <p className="mb-2">
              Dirección Valparaíso: Plaza Sotomayor 233. Teléfono: (32) 232 6400.
            </p>
            <p className="mb-2">
              Dirección Santiago: Ahumada 48, Piso 6. Santiago. Teléfono: (2) 2618 9000 / 9001
            </p>
            <div className="flex justify-center space-x-4 mt-4">
              <button className="text-blue-600 hover:text-blue-800 text-sm">
                Contactanos: Formulario de atención ciudadana
              </button>
              <button className="text-blue-600 hover:text-blue-800 text-sm">
                Política de Privacidad
              </button>
            </div>
            <p className="mt-4 text-xs text-gray-500">v2.0.1.4</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ListaPostulaciones;