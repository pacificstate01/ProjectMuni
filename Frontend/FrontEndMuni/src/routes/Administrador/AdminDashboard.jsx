import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { adminAPI } from "../../services/api";
import { ESTADOS, ANULABLES, etiquetaEstado, anularConMotivo } from "../../constants/estados";
import Swal from 'sweetalert2';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("concursos");
  const [concursos, setConcursos] = useState([]);
  const [postulaciones, setPostulaciones] = useState([]);
  const [inspectors, setInspectors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [concursoStatusFilter, setConcursoStatusFilter] = useState('all');
  const [folioFilter, setFolioFilter] = useState("");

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
            let data = [];
            if (concursosData?.results && Array.isArray(concursosData.results)) {
              data = concursosData.results;
            } else if (Array.isArray(concursosData)) {
              data = concursosData;
            }
            setConcursos(data);
          } catch {
            setConcursos([]);
          }
          break;
        case "postulaciones":
          try {
            const response = await adminAPI.getPostulaciones();


            let data = [];

            // CASE 1: Pagination (The data is inside .results)
            if (response.results && Array.isArray(response.results)) {
              data = response.results;
            }
            // CASE 2: Flat Array (No pagination)
            else if (Array.isArray(response)) {
              data = response;
            }

            setPostulaciones(data);
          } catch (error) {
            console.error("Error loading postulaciones:", error);
            setPostulaciones([]);
          }
          break;
        case "inspectors":
          try {
            const response = await adminAPI.listInspectors();
            const inspectorsData = response.data;
            setInspectors(Array.isArray(inspectorsData) ? inspectorsData : []);
          } catch {
            setInspectors([]);
          }
          break;
        default:
          break;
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

  const handleDeleteConcurso = async (concursoId) => {
    const result = await Swal.fire({
      title: '¿Eliminar Concurso?',
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    });
    if (result.isConfirmed) {
      try {
        await adminAPI.deleteConcurso(concursoId);
        setConcursos(concursos.filter((c) => c.id !== concursoId));
        Swal.fire('Eliminado', 'El concurso ha sido eliminado.', 'success');
      } catch (error) {
        console.error("Error deleting concurso:", error);
        Swal.fire('Error', 'No se pudo eliminar el concurso.', 'error');
      }
    }
  };

  const handleCloseConcurso = async (concursoId) => {
    const result = await Swal.fire({
      title: '¿Finalizar Concurso?',
      text: 'El concurso dejará de aceptar postulaciones. Después ya no se podrá editar ni reabrir.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d97706',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Sí, finalizar',
      cancelButtonText: 'Cancelar',
    });
    if (result.isConfirmed) {
      try {
        await adminAPI.updateConcurso(concursoId, { estado: 'finalizado' });
        setConcursos(concursos.map((c) =>
          c.id === concursoId ? { ...c, estado: 'finalizado', activo: false } : c
        ));
        Swal.fire('Finalizado', 'El concurso ha sido finalizado exitosamente.', 'success');
      } catch (error) {
        console.error("Error closing concurso:", error);
        Swal.fire('Error', error.response?.data?.message || 'No se pudo cerrar el concurso.', 'error');
      }
    }
  };

  const handleReviewPostulacion = (postulacionId) => {
    navigate(`/admin/revisar-postulacion/${postulacionId}`);
  };

  const handleCreateInspector = () => {
    navigate("/crear-inspector");
  };

  const handleToggleStatus = async (inspectorId) => {
    const inspector = inspectors.find((i) => i.id === inspectorId);
    const action = inspector.is_active ? "deshabilitar" : "activar";

    const result = await Swal.fire({
      title: `¿${inspector.is_active ? 'Deshabilitar' : 'Activar'} Inspector?`,
      text: `Se va a ${action} a ${inspector.primer_nombre} ${inspector.primer_apellido}.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: inspector.is_active ? '#d33' : '#10B981',
      cancelButtonColor: '#3085d6',
      confirmButtonText: `Sí, ${action}`,
      cancelButtonText: 'Cancelar',
    });
    if (result.isConfirmed) {
      try {
        const response = await adminAPI.toggleInspectorStatus(inspectorId);

        setInspectors(
          inspectors.map((insp) =>
            insp.id === inspectorId
              ? { ...insp, is_active: response.data.is_active }
              : insp
          )
        );
        Swal.fire('Listo', `Inspector ${action === 'activar' ? 'activado' : 'deshabilitado'} correctamente.`, 'success');
      } catch (error) {
        console.error("Error toggling inspector status:", error);
        Swal.fire('Error', error.response?.data?.error || 'Error al cambiar estado del inspector.', 'error');
      }
    }
  };

  const handleLogout = async () => {
    await adminAPI.logout();
    navigate("/admin");
  };

  const ConcursosStats = () => {
    const activos = concursos.filter(c => c.estado === 'activo').length;
    const borradores = concursos.filter(c => c.estado === 'borrador').length;
    const cancelados = concursos.filter(c => c.estado === 'cancelado').length;
    const finalizados = concursos.filter(c => c.estado === 'finalizado').length;

    // Full class names: Tailwind only generates the classes it can read in the source
    const tarjetas = [
      { key: 'all', label: 'Total', cantidad: concursos.length, base: 'bg-purple-50 border-purple-200', activa: 'bg-purple-100 border-purple-400 ring-2 ring-purple-500 ring-offset-1', texto: 'text-purple-700' },
      { key: 'activo', label: 'Activos', cantidad: activos, base: 'bg-blue-50 border-blue-200', activa: 'bg-blue-100 border-blue-400 ring-2 ring-blue-500 ring-offset-1', texto: 'text-blue-700' },
      { key: 'borrador', label: 'Borradores', cantidad: borradores, base: 'bg-yellow-50 border-yellow-200', activa: 'bg-yellow-100 border-yellow-400 ring-2 ring-yellow-500 ring-offset-1', texto: 'text-yellow-700' },
      { key: 'finalizado', label: 'Finalizados', cantidad: finalizados, base: 'bg-gray-50 border-gray-200', activa: 'bg-gray-100 border-gray-400 ring-2 ring-gray-500 ring-offset-1', texto: 'text-gray-700' },
      { key: 'cancelado', label: 'Cancelados', cantidad: cancelados, base: 'bg-red-50 border-red-200', activa: 'bg-red-100 border-red-400 ring-2 ring-red-500 ring-offset-1', texto: 'text-red-700' },
    ];

    return (
      <div className="grid grid-cols-5 gap-2 mb-6">
        {tarjetas.map((t) => {
          const seleccionada = concursoStatusFilter === t.key;
          return (
            <div
              key={t.key}
              onClick={() => setConcursoStatusFilter(seleccionada ? 'all' : t.key)}
              title={t.label}
              className={`border rounded-lg p-2 min-w-0 text-center shadow-sm cursor-pointer transition-all duration-200 hover:shadow-md ${seleccionada ? t.activa : t.base}`}
            >
              <div className={`text-lg md:text-xl font-bold leading-none mb-1 ${t.texto}`}>{t.cantidad}</div>
              <div className={`text-[10px] md:text-xs font-semibold tracking-tight truncate ${t.texto}`}>{t.label}</div>
            </div>
          );
        })}
      </div>
    );
  };



  return (
    <div className="min-h-screen bg-gray-50 py-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="/images/1-logo-muniarica-vertical-azul.png"
                alt="Logo"
                className="h-50 w-50"
              />
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">
                  Secretaría Comunal de Planificación
                </h1>
                <p className="text-sm text-gray-600">
                  Municipalidad de Arica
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

            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate("/admin/analytics")}
                className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg text-sm font-medium transition-all shadow-sm flex items-center space-x-2 border border-transparent"
              >
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                <span>Panel Analítico</span>
              </button>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-white hover:bg-red-50 text-red-600 border border-gray-200 hover:border-red-200 rounded text-sm font-medium transition-colors shadow-sm"
              >
                Salir
              </button>
            </div>
          </div>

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

        {/* Content Area */}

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
                  <ConcursosStats />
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
                    {(() => {
                      const filteredConcursos = concursoStatusFilter === 'all' 
                        ? concursos 
                        : concursos.filter(c => c.estado === concursoStatusFilter);

                      if (filteredConcursos.length === 0) {
                        return (
                          <p className="text-center text-gray-500 py-8">
                            No hay concursos que coincidan con el filtro
                          </p>
                        );
                      }

                      return filteredConcursos.map((concurso) => {
                        // Only grey out finalized or cancelled contests. Borrador stays active.
                        const isGreyedOut = concurso.estado === 'finalizado' || concurso.estado === 'cancelado';
                        // 1. CHECK: Does it have postulations?
                        const hasPostulations =
                          concurso.total_postulaciones > 0;

                        return (
                          <div
                            key={concurso.id}
                            className={`border rounded-lg p-4 transition-all ${
                              isGreyedOut
                                ? "bg-gray-100 border-gray-300 opacity-60"
                                : "bg-white border-gray-200 hover:bg-blue-50 hover:border-blue-300"
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <div className="flex-1">
                                <h3
                                  className={`font-semibold ${
                                    isGreyedOut
                                      ? "text-gray-500"
                                      : "text-gray-800"
                                  }`}
                                >
                                  {concurso.nombre}
                                  {concurso.estado !== 'activo' && (
                                    <span className="ml-2 text-xs uppercase text-gray-500">
                                      ({concurso.estado})
                                    </span>
                                  )}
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
                                    className={`px-2 py-1 rounded text-xs font-bold ${
                                      concurso.tipo === 'extraordinario'
                                        ? "bg-purple-100 text-purple-800"
                                        : "bg-blue-100 text-blue-800"
                                    }`}
                                  >
                                    {concurso.tipo === 'extraordinario' ? 'Extraordinario' : 'Ordinario'}
                                  </span>
                                  <span
                                    className={`px-2 py-1 rounded text-xs font-bold ${
                                      concurso.estado === 'activo'
                                        ? "bg-green-100 text-green-800"
                                        : concurso.estado === 'borrador'
                                        ? "bg-yellow-100 text-yellow-800"
                                        : concurso.estado === 'finalizado'
                                        ? "bg-blue-100 text-blue-800"
                                        : "bg-red-100 text-red-800"
                                    }`}
                                  >
                                    {concurso.estado.charAt(0).toUpperCase() + concurso.estado.slice(1)}
                                  </span>
                                  <span className="text-blue-600 font-medium">
                                    {concurso.total_postulaciones} postulaciones
                                  </span>
                                </div>
                              </div>

                              <div className="flex space-x-2">
                                {concurso.activo && (
                                  <button
                                    onClick={() => handleCloseConcurso(concurso.id)}
                                    className="px-3 py-1 rounded text-sm text-white bg-amber-500 hover:bg-amber-600 transition-colors"
                                    title="Finalizar concurso manualmente"
                                  >
                                    Finalizar
                                  </button>
                                )}
                                <button
                                  onClick={() => navigate(`/admin/editar-concurso/${concurso.id}`)}
                                  disabled={isGreyedOut}
                                  className={`px-3 py-1 rounded text-sm transition-colors ${
                                    isGreyedOut
                                      ? "bg-gray-300 cursor-not-allowed text-gray-500"
                                      : "text-white bg-blue-500 hover:bg-blue-600"
                                  }`}
                                  title={isGreyedOut ? `No se puede editar: el concurso está ${concurso.estado}` : "Editar concurso"}
                                >
                                  Editar
                                </button>
                                {/* 2. BUTTON LOGIC: only the Inspector Jefe can delete, and only without postulations */}
                                {(adminUser?.is_superuser || adminUser?.can_create_admins) && (
                                <button
                                  onClick={() =>
                                    handleDeleteConcurso(concurso.id)
                                  }
                                  disabled={hasPostulations} // Determines clickability
                                  title={
                                    hasPostulations
                                      ? "No se puede eliminar porque ya tiene postulaciones"
                                      : "Eliminar concurso"
                                  }
                                  className={`px-3 py-1 rounded text-sm text-white transition-colors ${
                                    hasPostulations
                                      ? "bg-gray-300 cursor-not-allowed text-gray-500" // DISABLED STYLE
                                      : isGreyedOut
                                      ? "bg-gray-400 hover:bg-gray-500"
                                      : "bg-red-500 hover:bg-red-600" // ENABLED STYLE
                                  }`}
                                >
                                  Eliminar
                                </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}

              {/* POSTULACIONES TAB */}
              {activeTab === "postulaciones" && (
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 mb-4">
                    Postulaciones
                  </h2>

                  {/* Status Filter Cards */}
                  <div className="grid grid-cols-6 gap-2 mb-6">
                    {[
                      { key: ESTADOS.ENVIADA, label: etiquetaEstado(ESTADOS.ENVIADA), baseColor: 'yellow' },
                      { key: ESTADOS.EN_REVISION, label: etiquetaEstado(ESTADOS.EN_REVISION), baseColor: 'purple' },
                      { key: ESTADOS.REQUIERE_SUBSANACION, label: etiquetaEstado(ESTADOS.REQUIERE_SUBSANACION), baseColor: 'orange' },
                      { key: ESTADOS.ADMISIBLE, label: etiquetaEstado(ESTADOS.ADMISIBLE), baseColor: 'green' },
                      { key: ESTADOS.NO_ADMISIBLE, label: etiquetaEstado(ESTADOS.NO_ADMISIBLE), baseColor: 'red' },
                      { key: ESTADOS.ANULADA, label: etiquetaEstado(ESTADOS.ANULADA), baseColor: 'gray' },
                    ].map((card) => {
                      const count = postulaciones.filter((p) => p.estado === card.key).length;
                      
                      const isActive = statusFilter === card.key;
                      const baseColor = card.baseColor;
                      const cardClass = `border rounded-lg p-2 text-center shadow-sm cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-md flex flex-col justify-center ${
                        isActive 
                          ? `bg-${baseColor}-100 border-${baseColor}-400 ring-2 ring-${baseColor}-500 ring-offset-1` 
                          : `bg-${baseColor}-50 border-${baseColor}-200`
                      }`;

                      return (
                        <div
                          key={card.key}
                          onClick={() => setStatusFilter(isActive ? 'all' : card.key)}
                          className={cardClass}
                          title={card.label}
                        >
                          <div className={`text-lg md:text-xl font-bold text-${baseColor}-600 leading-none mb-1`}>{count}</div>
                          <div className={`text-[10px] md:text-xs text-${baseColor}-800 font-semibold tracking-tight truncate`}>{card.label}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Folio Search */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Buscar por N° Folio
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: PO260001"
                      value={folioFilter}
                      onChange={(e) => setFolioFilter(e.target.value)}
                      className="w-full md:w-1/3 border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  {postulaciones.filter((p) => {
                    const matchesStatus = statusFilter === 'all' || p.estado === statusFilter;
                    const matchesFolio = folioFilter.trim() === "" || 
                                         (p.codigo_folio && p.codigo_folio.toLowerCase().includes(folioFilter.toLowerCase().trim()));
                    return matchesStatus && matchesFolio;
                  }).length === 0 ? (
                    <p className="text-center text-gray-500 py-8">
                      No hay postulaciones {statusFilter !== 'all' ? 'con este filtro' : 'para revisar'}
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {postulaciones.filter((p) => {
                        const matchesStatus = statusFilter === 'all' || p.estado === statusFilter;
                        const matchesFolio = folioFilter.trim() === "" || 
                                             (p.codigo_folio && p.codigo_folio.toLowerCase().includes(folioFilter.toLowerCase().trim()));
                        return matchesStatus && matchesFolio;
                      }).map((postulacion) => (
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
                                {postulacion.codigo_folio && (
                                  <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-xs font-bold text-gray-700">
                                    {postulacion.codigo_folio}
                                  </span>
                                )}
                                <span>ID: {postulacion.id}</span>
                                <span>
                                  Fecha:{" "}
                                  {new Date(
                                    postulacion.fecha_postulacion
                                  ).toLocaleDateString()}
                                </span>
                                <span
                                  className={`px-2 py-1 rounded text-xs font-semibold ${
                                    {
                                      [ESTADOS.BORRADOR]: "bg-yellow-100 text-yellow-800",
                                      [ESTADOS.ENVIADA]: "bg-blue-100 text-blue-800",
                                      [ESTADOS.EN_REVISION]: "bg-purple-100 text-purple-800",
                                      [ESTADOS.REQUIERE_SUBSANACION]: "bg-orange-100 text-orange-800",
                                      [ESTADOS.ADMISIBLE]: "bg-green-100 text-green-800",
                                      [ESTADOS.NO_ADMISIBLE]: "bg-red-100 text-red-800",
                                      [ESTADOS.ANULADA]: "bg-gray-200 text-gray-700 line-through"
                                    }[postulacion.estado] || "bg-gray-100 text-gray-800"
                                  }`}
                                >
                                  {etiquetaEstado(postulacion.estado)}
                                </span>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              {(adminUser?.is_superuser || adminUser?.can_create_admins) &&
                                ANULABLES.includes(postulacion.estado) && (
                                <button
                                  onClick={async () => {
                                    if (await anularConMotivo(Swal, adminAPI, postulacion.id)) loadDashboardData();
                                  }}
                                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 px-3 py-2 rounded text-sm"
                                  title="Solo Inspector-Jefe"
                                >
                                  Anular
                                </button>
                              )}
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
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* INSPECTORS TAB */}
              {(adminUser?.is_superuser || adminUser?.can_create_admins) &&
                activeTab === "inspectors" && (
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
                          const isCurrentUser = inspector.id === adminUser?.id;

                          // Check if the current user has permission to modify this inspector
                          const canModify =
                            !isCurrentUser &&
                            (adminUser?.is_superuser ||
                              (adminUser?.can_create_admins && !inspector.is_superuser));

                          return (
                            <div
                              key={inspector.id}
                              // ADDED: Opacity change if disabled
                              className={`border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-all ${
                                !inspector.is_active
                                  ? "bg-gray-100 opacity-75"
                                  : "bg-white"
                              }`}
                            >
                              <div className="flex justify-between items-center">
                                <div className="flex-1">
                                  <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                                    {inspector.primer_nombre}{" "}
                                    {inspector.primer_apellido}
                                    {/* ADDED: Status Badge */}
                                    {!inspector.is_active && (
                                      <span className="bg-gray-500 text-white px-2 py-0.5 rounded text-xs">
                                        Deshabilitado
                                      </span>
                                    )}
                                    {inspector.is_superuser && (
                                      <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">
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

                                {/* Action Buttons */}
                                <div className="flex items-center">
                                  {/* Super Admin: everyone. Inspector-Jefe: everyone but the Super Admin */}
                                  {canModify ? (
                                    <button
                                      onClick={() =>
                                        handleToggleStatus(inspector.id)
                                      }
                                      className={`px-4 py-2 rounded text-sm font-medium text-white transition-colors ${
                                        inspector.is_active
                                          ? "bg-orange-500 hover:bg-orange-600"
                                          : "bg-green-500 hover:bg-green-600"
                                      }`}
                                    >
                                      {inspector.is_active
                                        ? "Deshabilitar"
                                        : "Activar"}
                                    </button>
                                  ) : (
                                    // Optional: Show "View Only" text for Inspector Jefe so it doesn't look broken
                                    !isCurrentUser && (
                                      <span className="text-gray-400 text-xs italic">
                                        Solo lectura
                                      </span>
                                    )
                                  )}

                                  {isCurrentUser && (
                                    <span className="text-gray-400 text-sm italic ml-2">
                                      (Tú)
                                    </span>
                                  )}
                                </div>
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
                src="/images/1-logo-muniarica-horizontal-azul.png"
                alt="Logo"
                className="h-20"
              />
            </div>
            <p className="font-semibold mb-2">
              Secretaría Comunal de Planificación
            </p>
            <p className="mb-2">Municipalidad de Arica</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default AdminDashboard;
