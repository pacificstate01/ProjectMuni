import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { adminAPI } from "../../services/api";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("concursos");
  const [concursos, setConcursos] = useState([]);
  const [postulaciones, setPostulaciones] = useState([]);
  const [inspectors, setInspectors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    totalConcursos: 0,
    totalPostulaciones: 0,
    postulacionesPendientes: 0,
    totalUsuarios: 0,
  });

  const adminUser = JSON.parse(localStorage.getItem("admin_user"));

  useEffect(() => {
    loadDashboardData();
  }, [activeTab]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case "concursos":
          try {
            const concursosData = await adminAPI.getConcursos();
            setConcursos(Array.isArray(concursosData) ? concursosData : []);
          } catch (error) {
            console.log("Concursos endpoint not available yet");
            setConcursos([]);
          }
          break;
        case "postulaciones":
          try {
            const postulacionesData = await adminAPI.getPostulaciones();
            setPostulaciones(
              Array.isArray(postulacionesData) ? postulacionesData : []
            );
          } catch (error) {
            console.log("Postulaciones endpoint not available yet");
            setPostulaciones([]);
          }
          break;
        case "inspectors":
          try {
            const response = await adminAPI.listInspectors();
            const inspectorsData = response.data;
            setInspectors(Array.isArray(inspectorsData) ? inspectorsData : []);
          } catch (error) {
            console.log("Inspectors endpoint error:", error);
            setInspectors([]);
          }
          break;
        default:
          break;
      }

      try {
        const statsData = await adminAPI.getStats();
        setStats(
          statsData || {
            totalConcursos: 0,
            totalPostulaciones: 0,
            postulacionesPendientes: 0,
            totalUsuarios: 0,
          }
        );
      } catch (error) {
        console.log("Stats endpoint not available yet");
        setStats({
          totalConcursos: 0,
          totalPostulaciones: 0,
          postulacionesPendientes: 0,
          totalUsuarios: 0,
        });
      }
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCrearConcurso = () => {
    navigate("/admin/crear-concurso");
  };

  const handleEditConcurso = (concursoId) => {
    navigate(`/admin/editar-concurso/${concursoId}`);
  };

  const handleDeleteConcurso = async (concursoId) => {
    if (window.confirm("¿Estás seguro de eliminar este concurso?")) {
      try {
        await adminAPI.deleteConcurso(concursoId);
        setConcursos(concursos.filter((c) => c.id !== concursoId));
      } catch (error) {
        console.error("Error deleting concurso:", error);
      }
    }
  };

  const handleViewStats = (concursoId) => {
    navigate(`/admin/estadisticas/${concursoId}`);
  };

  const handleReviewPostulacion = (postulacionId) => {
    navigate(`/admin/revisar-postulacion/${postulacionId}`);
  };

  const handleCreateInspector = () => {
    navigate("/crear-inspector");
  };

  const handleEliminarInspector = async (inspectorId) => {
    if (
      window.confirm(
        "¿Estás seguro de eliminar este inspector? Esta acción no se puede deshacer."
      )
    ) {
      try {
        await adminAPI.deleteInspector(inspectorId);
        // Remove from local state
        setInspectors(
          inspectors.filter((inspector) => inspector.id !== inspectorId)
        );
      } catch (error) {
        console.error("Error deleting inspector:", error);
        alert(
          "Error al eliminar inspector: " +
            (error.response?.data?.error || error.message)
        );
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("admin_access_token");
    localStorage.removeItem("admin_refresh_token");
    localStorage.removeItem("admin_user");
    navigate("/admin");
  };

  const StatsOverview = () => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
        <div className="text-2xl font-bold text-blue-600">
          {stats.totalConcursos}
        </div>
        <div className="text-sm text-blue-800">Concursos Activos</div>
      </div>
      <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
        <div className="text-2xl font-bold text-green-600">
          {stats.totalPostulaciones}
        </div>
        <div className="text-sm text-green-800">Total Postulaciones</div>
      </div>
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
        <div className="text-2xl font-bold text-yellow-600">
          {stats.postulacionesPendientes}
        </div>
        <div className="text-sm text-yellow-800">Pendientes de Revisión</div>
      </div>
      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
        <div className="text-2xl font-bold text-purple-600">
          {stats.totalUsuarios}
        </div>
        <div className="text-sm text-purple-800">Usuarios Registrados</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="mb-8">
          {/* Logo and title with user info and Salir button */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="../images/cnca-footer.jpg"
                alt="Logo"
                className="h-16 w-auto"
              />
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">
                  Subsecretaría de las Culturas y las Artes
                </h1>
                <p className="text-sm text-gray-600">
                  Ministerio de las Culturas, las Artes y el Patrimonio
                </p>
                <p className="text-sm text-blue-600 font-semibold">
                  Panel de Administración
                </p>
                {adminUser && (
                  <p className="text-xs text-gray-500">
                    Conectado como: {adminUser.primer_nombre}{" "}
                    {adminUser.primer_apellido}
                    {/* Super Admin */}
                    {adminUser.is_superuser && (
                      <span className="ml-2 bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">
                        Super Admin
                      </span>
                    )}
                    {/* Inspector-Jefe */}
                    {adminUser.can_create_admins && !adminUser.is_superuser && (
                      <span className="ml-2 bg-purple-100 text-purple-800 px-2 py-1 rounded-full text-xs">
                        Inspector-Jefe
                      </span>
                    )}
                    {/* Regular Inspector */}
                    {!adminUser.can_create_admins &&
                      !adminUser.is_superuser && (
                        <span className="ml-2 bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
                          Inspector
                        </span>
                      )}
                  </p>
                )}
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
                activeTab === "concursos"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-500 hover:text-gray-700"
              }`}
              onClick={() => setActiveTab("concursos")}
            >
              Concursos
            </button>
            <button
              className={`font-medium pb-2 ${
                activeTab === "postulaciones"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-500 hover:text-gray-700"
              }`}
              onClick={() => setActiveTab("postulaciones")}
            >
              Postulaciones
            </button>
              
            {(adminUser?.is_superuser || adminUser?.can_create_admins) && (
            <button
              className={`font-medium pb-2 ${
                activeTab === "inspectors"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-500 hover:text-gray-700"
              }`}
              onClick={() => setActiveTab("inspectors")}
            >
              Inspectores
            </button>
            )}
          </div>
        </div>

        {/* Stats Overview */}
        <StatsOverview />

        {/* Content Area */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Cargando...</p>
            </div>
          ) : (
            <>
              {/* CONCURSOS TAB */}
              {activeTab === "concursos" && (
                <div>
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-gray-800">
                      Concursos Disponibles
                    </h2>
                    <button
                      onClick={handleCrearConcurso}
                      className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
                    >
                      Crear Concurso
                    </button>
                  </div>

                  {/* Concursos List */}
                  <div className="space-y-4">
                    {concursos.length === 0 ? (
                      <p className="text-center text-gray-500 py-8">
                        No hay concursos disponibles
                      </p>
                    ) : (
                      concursos.map((concurso) => (
                        <div
                          key={concurso.id}
                          className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                        >
                          <div className="flex justify-between items-center">
                            <div className="flex-1">
                              <h3 className="font-semibold text-gray-800">
                                {concurso.nombre}
                              </h3>
                              <div className="flex space-x-4 text-sm text-gray-600 mt-1">
                                <span>
                                  Apertura:{" "}
                                  {new Date(
                                    concurso.fecha_apertura
                                  ).toLocaleDateString()}
                                </span>
                                <span>
                                  Cierre:{" "}
                                  {new Date(
                                    concurso.fecha_cierre
                                  ).toLocaleDateString()}
                                </span>
                                <span
                                  className={`px-2 py-1 rounded ${
                                    concurso.activo
                                      ? "bg-green-100 text-green-800"
                                      : "bg-gray-100 text-gray-800"
                                  }`}
                                >
                                  {concurso.activo ? "Activo" : "Inactivo"}
                                </span>
                                <span className="text-blue-600">
                                  {concurso.total_postulaciones} postulaciones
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
                                onClick={() =>
                                  handleDeleteConcurso(concurso.id)
                                }
                                className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm"
                              >
                                Eliminar
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* POSTULACIONES TAB */}
              {activeTab === "postulaciones" && (
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 mb-6">
                    Postulaciones
                  </h2>

                  {postulaciones.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">
                      No hay postulaciones para revisar
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {postulaciones.map((postulacion) => (
                        <div
                          key={postulacion.id}
                          className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                        >
                          <div className="flex justify-between items-center">
                            <div className="flex-1">
                              <h3 className="font-semibold text-gray-800">
                                {postulacion.usuario_nombre} -{" "}
                                {postulacion.concurso_nombre}
                              </h3>
                              <div className="flex space-x-4 text-sm text-gray-600 mt-1">
                                <span>Postulación ID: {postulacion.id}</span>
                                <span>
                                  Fecha:{" "}
                                  {new Date(
                                    postulacion.fecha_postulacion
                                  ).toLocaleDateString()}
                                </span>
                                <span
                                  className={`px-2 py-1 rounded ${
                                    postulacion.estado === "pendiente"
                                      ? "bg-yellow-100 text-yellow-800"
                                      : postulacion.estado === "aprobada"
                                      ? "bg-green-100 text-green-800"
                                      : "bg-red-100 text-red-800"
                                  }`}
                                >
                                  {postulacion.estado}
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() =>
                                handleReviewPostulacion(postulacion.id)
                              }
                              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded text-sm"
                            >
                              Revisar
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* INSPECTORS TAB */}
              {(adminUser?.is_superuser || adminUser?.can_create_admins) && activeTab === "inspectors" && (
                <div>
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-gray-800">
                      Gestión de Inspectores
                    </h2>
                    {adminUser?.can_create_admins && (
                      <button
                        onClick={handleCreateInspector}
                        className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
                      >
                        Crear Inspector
                      </button>
                    )}
                  </div>

                  {inspectors.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">
                      No hay inspectores registrados
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {inspectors.map((inspector) => {
                        // Determine if this inspector can be deleted
                        const isCurrentUser = inspector.id === adminUser?.id;
                        const isSuperAdmin = inspector.is_superuser;
                        const canDelete =
                          adminUser?.can_create_admins &&
                          !isCurrentUser &&
                          !isSuperAdmin;

                        return (
                          <div
                            key={inspector.id}
                            className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                          >
                            <div className="flex justify-between items-center">
                              <div className="flex-1">
                                <h3 className="font-semibold text-gray-800">
                                  {inspector.primer_nombre}{" "}
                                  {inspector.primer_apellido}
                                  
                                  {inspector.is_superuser && (
                                    <span className="ml-2 bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">
                                      Super Admin
                                    </span>
                                  )}
                                </h3>
                                <div className="flex space-x-4 text-sm text-gray-600 mt-1">
                                  <span>Email: {inspector.email}</span>
                                  <span>RUT: {inspector.rut_completo}</span>
                                  {inspector.can_create_admins &&
                                    !inspector.is_superuser && (
                                      <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs">
                                        Inspector-Jefe
                                      </span>
                                    )}
                                  {!inspector.can_create_admins &&
                                    !inspector.is_superuser && (
                                      <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                                        Inspector
                                      </span>
                                    )}
                                </div>
                              </div>
                              {canDelete && (
                                <button
                                  onClick={() =>
                                    handleEliminarInspector(inspector.id)
                                  }
                                  className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded text-sm"
                                >
                                  Eliminar
                                </button>
                              )}
                              {isCurrentUser && (
                                <span className="text-gray-400 text-sm">
                                  (Tú)
                                </span>
                              )}
                              {isSuperAdmin &&
                                adminUser?.can_create_admins &&
                                !adminUser?.is_superuser && (
                                  <span className="text-gray-400 text-sm">
                                    No se puede eliminar
                                  </span>
                                )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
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
