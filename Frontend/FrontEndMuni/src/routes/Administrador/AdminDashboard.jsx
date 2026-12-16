import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { adminAPI } from "../../services/api";
import { ESTADOS, ANULABLES, FINALES, etiquetaEstado, etiquetaPostulacion, anularConMotivo } from "../../constants/estados";
import Swal, { escaparHtml } from '../../utils/swal';
import CampoFecha from "../../components/forms/CampoFecha";
import TabPostulantes from "./TabPostulantes";
import TabArchivo from "./TabArchivo";
import { formatFecha, formatFechaHora, formatearRut } from "../../utils/formHelpers";
import { etiquetaConcurso, fueraDePlazo } from "../../constants/concursos";
import PlazoSubsanacion from "../../components/PlazoSubsanacion";

// How long a review has been running, for the list: "15 min", "2 h 05 min", "3 d 4 h"
const tiempoTranscurrido = (segundos) => {
  const min = Math.floor(segundos / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ${String(min % 60).padStart(2, "0")} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // Coming back from a page (e.g. a reviewer's profile) can reopen its tab
  const [activeTab, setActiveTab] = useState(location.state?.tab || "concursos");
  // Concursos and Postulaciones show the current ones or their Historial (archived concursos)
  const [verHistorial, setVerHistorial] = useState(Boolean(location.state?.historial));
  const [concursos, setConcursos] = useState([]);
  const [postulaciones, setPostulaciones] = useState([]);
  const [inspectors, setInspectors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [concursoStatusFilter, setConcursoStatusFilter] = useState('all');
  const [folioFilter, setFolioFilter] = useState("");
  // Postulaciones tab: filters, totals and pagination come from the server
  const [busqueda, setBusqueda] = useState("");
  const [filtroConcurso, setFiltroConcurso] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [pagina, setPagina] = useState(1);
  const [totalPostulaciones, setTotalPostulaciones] = useState(0);
  const [conteoEstados, setConteoEstados] = useState({});
  const [opcionesConcursos, setOpcionesConcursos] = useState([]);
  const [cargandoPostulaciones, setCargandoPostulaciones] = useState(false);
  const ultimaConsulta = useRef(0);
  const POR_PAGINA = 50;
  const totalPaginas = Math.max(1, Math.ceil(totalPostulaciones / POR_PAGINA));
  const hayFiltros = statusFilter !== 'all' || Boolean(filtroConcurso || fechaDesde || fechaHasta || busqueda);

  const adminUser = JSON.parse(localStorage.getItem("admin_user"));

  useEffect(() => {
    // Postulaciones and Postulantes load their own data (filters and pages)
    if (activeTab !== "postulaciones" && activeTab !== "postulantes") loadDashboardData();
  }, [activeTab]);

  // The folio search waits for the user to stop typing
  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(folioFilter.trim());
      setPagina(1);
    }, 400);
    return () => clearTimeout(t);
  }, [folioFilter]);

  useEffect(() => {
    if (activeTab === "postulaciones") cargarPostulaciones();
  }, [activeTab, statusFilter, filtroConcurso, fechaDesde, fechaHasta, busqueda, pagina]);

  useEffect(() => {
    if (activeTab !== "postulaciones" || opcionesConcursos.length > 0) return;
    adminAPI.getConcursos({ archivado: "false" })
      .then((data) => setOpcionesConcursos(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []))
      .catch(() => setOpcionesConcursos([]));
  }, [activeTab]);

  const cargarPostulaciones = async () => {
    const consulta = ++ultimaConsulta.current;
    const params = { page: pagina, archivada: "false" }; // archived ones are in the Historial view
    if (statusFilter !== 'all') params.estado = statusFilter;
    if (filtroConcurso) params.concurso = filtroConcurso;
    if (fechaDesde) params.fecha_desde = fechaDesde;
    if (fechaHasta) params.fecha_hasta = fechaHasta;
    if (busqueda) params.search = busqueda;
    setCargandoPostulaciones(true);
    try {
      const data = await adminAPI.getPostulaciones(params);
      if (consulta !== ultimaConsulta.current) return; // a newer search already answered
      setPostulaciones(Array.isArray(data?.results) ? data.results : []);
      setTotalPostulaciones(data?.count || 0);
      setConteoEstados(data?.conteo_estados || {});
    } catch (error) {
      if (consulta !== ultimaConsulta.current) return;
      // A page left empty by a change (e.g. after annulling) goes back to the first one
      if (error.response?.status === 404 && pagina > 1) {
        setPagina(1);
        return;
      }
      console.error("Error loading postulaciones:", error);
      setPostulaciones([]);
      setTotalPostulaciones(0);
      setConteoEstados({});
    } finally {
      if (consulta === ultimaConsulta.current) setCargandoPostulaciones(false);
    }
  };

  // Every filter change goes back to the first page
  const cambiarFiltro = (setter) => (valor) => {
    setter(valor);
    setPagina(1);
  };

  const limpiarFiltros = () => {
    setStatusFilter('all');
    setFiltroConcurso("");
    setFechaDesde("");
    setFechaHasta("");
    setFolioFilter("");
    setBusqueda("");
    setPagina(1);
  };

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case "concursos":
          try {
            const concursosData = await adminAPI.getConcursos({ archivado: "false" });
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

  const recargarConcursos = async () => {
    try {
      const data = await adminAPI.getConcursos({ archivado: "false" });
      setConcursos(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []);
    } catch {
      // keeps the current list
    }
  };

  // Moves a finished concurso, with its postulaciones, to the Historial
  const handleArchivarConcurso = async (concurso) => {
    const { isConfirmed } = await Swal.fire({
      title: '¿Archivar concurso?',
      html: `<p>"${escaparHtml(concurso.nombre)}" y sus postulaciones dejan de aparecer en Concursos y Postulaciones `
        + `y pasan al <strong>Historial</strong> (año ${escaparHtml(concurso.anio)}), dentro de esas mismas secciones.</p>`
        + '<p class="mt-2 text-sm text-gray-600">Se puede desarchivar después si fue un error.</p>',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, archivar',
    });
    if (!isConfirmed) return;
    try {
      await adminAPI.archivarConcurso(concurso.id);
      setConcursos((lista) => lista.filter((c) => c.id !== concurso.id));
      Swal.fire({ title: 'Archivado', text: `El concurso quedó en el Historial ${concurso.anio}.`, icon: 'success' });
    } catch (error) {
      Swal.fire({ title: 'No se pudo archivar', text: error.response?.data?.error || 'Intente nuevamente.', icon: 'error' });
    }
  };

  // Moves a postulación with its final result to the Historial
  const handleArchivarPostulacion = async (postulacion) => {
    const { isConfirmed } = await Swal.fire({
      title: '¿Archivar postulación?',
      html: `<p>La postulación <strong>${escaparHtml(postulacion.codigo_folio)}</strong> (${escaparHtml(etiquetaEstado(postulacion.estado).toLowerCase())}) `
        + 'deja de aparecer en las vigentes y pasa al <strong>Historial</strong>.</p>'
        + '<p class="mt-2 text-sm text-gray-600">Se puede desarchivar después si fue un error.</p>',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, archivar',
    });
    if (!isConfirmed) return;
    try {
      await adminAPI.archivarPostulacion(postulacion.id);
      Swal.fire('Archivada', 'La postulación pasó al Historial.', 'success');
      cargarPostulaciones();
    } catch (error) {
      Swal.fire({ title: 'No se pudo archivar', text: error.response?.data?.error || 'Intente nuevamente.', icon: 'error' });
    }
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
        recargarConcursos();
      } catch (error) {
        console.error("Error closing concurso:", error);
        Swal.fire({ title: 'Error', text: error.response?.data?.message || 'No se pudo cerrar el concurso.', icon: 'error' });
      }
    }
  };

  // A review belongs to whoever opened its first form; the Inspector Jefe is never blocked
  const revisionBloqueada = (p) =>
    p.estado === ESTADOS.EN_REVISION && Boolean(p.revisor_en_curso_id) &&
    p.revisor_en_curso_id !== adminUser?.id && !(adminUser?.is_superuser || adminUser?.can_create_admins);

  const handleReviewPostulacion = (postulacionId) => {
    navigate(`/admin/revisar-postulacion/${postulacionId}`, {
      state: { volverState: { tab: "postulaciones", historial: verHistorial } },
    });
  };

  const handleCreateInspector = () => {
    navigate("/crear-inspector");
  };

  const handleToggleStatus = async (inspectorId) => {
    const inspector = inspectors.find((i) => i.id === inspectorId);
    const action = inspector.is_active ? "deshabilitar" : "activar";

    const result = await Swal.fire({
      title: `¿${inspector.is_active ? 'Deshabilitar' : 'Activar'} cuenta?`,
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
        Swal.fire({ title: 'Listo', text: `Cuenta ${action === 'activar' ? 'activada' : 'deshabilitada'} correctamente.`, icon: 'success' });
      } catch (error) {
        console.error("Error toggling inspector status:", error);
        Swal.fire({ title: 'Error', text: error.response?.data?.error || 'Error al cambiar el estado de la cuenta.', icon: 'error' });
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
            <div className="flex items-center gap-5">
              <img
                src="/images/1-logo-muniarica-vertical-azul.png"
                alt="Municipalidad de Arica"
                className="h-24 w-auto shrink-0"
              />
              <div className="text-left border-l border-gray-200 pl-5 space-y-1">
                <h1 className="text-xl font-bold text-gray-900 leading-tight">
                  Secretaría Comunal de Planificación
                </h1>
                <p className="text-sm text-gray-600 leading-snug">
                  Municipalidad de Arica
                  <span className="mx-2 text-gray-300">|</span>
                  <span className="text-blue-600 font-semibold">Panel de Administración</span>
                </p>
                {adminUser && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-gray-500">
                    <span>
                      Conectado como{" "}
                      <span className="font-medium text-gray-700">
                        {[adminUser.primer_nombre, adminUser.primer_apellido].filter(Boolean).join(" ") || adminUser.email}
                      </span>
                    </span>
                    {/* Role */}
                    {adminUser.is_superuser ? (
                      <span className="inline-flex items-center bg-red-100 text-red-800 px-2 py-0.5 rounded-full font-medium">
                        Superadministrador
                      </span>
                    ) : adminUser.can_create_admins ? (
                      <span className="inline-flex items-center bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-medium">
                        Inspector Jefe
                      </span>
                    ) : (
                      <span className="inline-flex items-center bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-medium">
                        Revisor
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-3">
              {/* The analytics is only for the Inspector Jefe and the superadmin */}
              {(adminUser?.is_superuser || adminUser?.can_create_admins) && (
              <button
                onClick={() => navigate("/admin/analytics")}
                className="btn btn-primario flex items-center space-x-2"
              >
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                <span>Panel Analítico</span>
              </button>
              )}
              <button
                onClick={handleLogout}
                className="btn btn-secundario"
              >
                Salir
              </button>
            </div>
          </div>

          <div className="flex justify-center border-b border-gray-200 pb-4">
            <div className="pestanas" role="tablist">
            <button
              className={`pestana ${activeTab === "concursos" ? "pestana-activa" : ""}`}
              onClick={() => setActiveTab("concursos")}
            >
              Concursos
            </button>
            <button
              className={`pestana ${activeTab === "postulaciones" ? "pestana-activa" : ""}`}
              onClick={() => setActiveTab("postulaciones")}
            >
              Postulaciones
            </button>

            {(adminUser?.is_superuser || adminUser?.can_create_admins) && (
              <button
                className={`pestana ${activeTab === "inspectors" ? "pestana-activa" : ""}`}
                onClick={() => setActiveTab("inspectors")}
              >
                Revisores
              </button>
            )}

            {(adminUser?.is_superuser || adminUser?.can_create_admins) && (
              <button
                className={`pestana ${activeTab === "postulantes" ? "pestana-activa" : ""}`}
                onClick={() => setActiveTab("postulantes")}
              >
                Postulantes
              </button>
            )}
            </div>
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
              {/* Vigentes / Historial switch of the Concursos and Postulaciones sections */}
              {(activeTab === "concursos" || activeTab === "postulaciones") && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 pb-4 border-b border-gray-100">
                  <p className="text-sm text-gray-600">
                    {verHistorial
                      ? (activeTab === "concursos"
                        ? "Historial: concursos terminados y archivados, por año."
                        : "Historial: postulaciones archivadas (una a una o con su concurso), por año.")
                      : (activeTab === "concursos"
                        ? "Concursos vigentes. Los terminados y archivados están en el Historial."
                        : "Postulaciones vigentes. Las con resultado final se archivan con el botón Archivar y pasan al Historial.")}
                  </p>
                  <div className="pestanas self-start" role="tablist" aria-label="Vista">
                    {[[false, "Vigentes"], [true, "Historial"]].map(([valor, texto]) => (
                      <button
                        key={texto}
                        role="tab"
                        aria-selected={verHistorial === valor}
                        onClick={() => setVerHistorial(valor)}
                        className={`pestana ${verHistorial === valor ? "pestana-activa" : ""}`}
                      >
                        {valor && (
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                          </svg>
                        )}
                        {texto}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {verHistorial && (activeTab === "concursos" || activeTab === "postulaciones") && (
                <TabArchivo
                  key={activeTab}
                  adminUser={adminUser}
                  modo={activeTab === "concursos" ? "concursos" : "postulaciones"}
                  titulo={activeTab === "concursos" ? "Historial de concursos" : "Historial de postulaciones"}
                />
              )}

              {/* CONCURSOS TAB */}
              {activeTab === "concursos" && !verHistorial && (
                <div>
                  <ConcursosStats />
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-gray-800">
                      Concursos Disponibles
                    </h2>
                    <button
                      onClick={handleCrearConcurso}
                      className="btn btn-primario"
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
                        const puedeArchivar = adminUser?.is_superuser || adminUser?.can_create_admins;
                        const listoParaArchivar = isGreyedOut && puedeArchivar && !concurso.error_archivar;
                        const sinResultado = isGreyedOut ? concurso.postulaciones_sin_resultado || 0 : 0;
                        // 1. CHECK: Does it have postulations?
                        const hasPostulations =
                          concurso.total_postulaciones > 0;

                        return (
                          <div
                            key={concurso.id}
                            className={`border rounded-lg p-4 transition-all ${
                              listoParaArchivar
                                ? "bg-amber-50/60 border-amber-300"
                                : sinResultado > 0
                                ? "bg-white border-orange-200"
                                : isGreyedOut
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
                                      ({etiquetaConcurso(concurso.estado)})
                                    </span>
                                  )}
                                  {/* Still "activo" but outside its dates: applicants no longer see it */}
                                  {fueraDePlazo(concurso) && (
                                    <span className="ml-2 text-xs uppercase text-gray-500">
                                      ({fueraDePlazo(concurso) === "antes" ? "aún no abre" : "plazo cerrado"})
                                    </span>
                                  )}
                                  {listoParaArchivar && (
                                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                      Listo para archivar
                                    </span>
                                  )}
                                  {sinResultado > 0 && (
                                    <span
                                      className="ml-2 inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800"
                                      title="Para archivar el concurso, estas postulaciones deben quedar admisibles, no admisibles o anuladas"
                                    >
                                      {sinResultado} {sinResultado === 1 ? "postulación sin resultado" : "postulaciones sin resultado"}
                                    </span>
                                  )}
                                </h3>

                                <div className="flex space-x-4 text-sm text-gray-600 mt-1">
                                  <span>
                                    Apertura:{" "}
                                    {formatFecha(concurso.fecha_apertura)}
                                  </span>
                                  <span>
                                    Cierre:{" "}
                                    {formatFecha(concurso.fecha_cierre)}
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
                                    className="btn btn-secundario btn-chico"
                                    title="Finalizar concurso manualmente"
                                  >
                                    Finalizar
                                  </button>
                                )}
                                <button
                                  onClick={() => navigate(`/admin/editar-concurso/${concurso.id}`)}
                                  disabled={isGreyedOut}
                                  className="btn btn-secundario btn-chico"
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
                                  className="btn btn-peligro btn-chico"
                                >
                                  Eliminar
                                </button>
                                )}
                                {(adminUser?.is_superuser || adminUser?.can_create_admins) && isGreyedOut && (
                                  <button
                                    onClick={() => handleArchivarConcurso(concurso)}
                                    disabled={Boolean(concurso.error_archivar)}
                                    title={concurso.error_archivar || "Último paso: sale de los vigentes y pasa al Historial"}
                                    className="btn btn-archivar"
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                                    Archivar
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
              {activeTab === "postulaciones" && !verHistorial && (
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
                      const count = conteoEstados[card.key] || 0;
                      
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
                          onClick={() => cambiarFiltro(setStatusFilter)(isActive ? 'all' : card.key)}
                          className={cardClass}
                          title={card.label}
                        >
                          <div className={`text-lg md:text-xl font-bold text-${baseColor}-600 leading-none mb-1`}>{count}</div>
                          <div className={`text-[10px] md:text-xs text-${baseColor}-800 font-semibold tracking-tight truncate`}>{card.label}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Filters (applied by the server, also to the cards' totals) */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Concurso</label>
                      <select
                        value={filtroConcurso}
                        onChange={(e) => cambiarFiltro(setFiltroConcurso)(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Todos los concursos</option>
                        {opcionesConcursos.map((c) => (
                          <option key={c.id} value={c.id}>{c.nombre}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Enviada desde</label>
                      <CampoFecha value={fechaDesde} onChange={(valor) => cambiarFiltro(setFechaDesde)(valor || "")}
                        max={fechaHasta || undefined} ariaLabel="Enviada desde"
                        inputClassName="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Enviada hasta</label>
                      <CampoFecha value={fechaHasta} onChange={(valor) => cambiarFiltro(setFechaHasta)(valor || "")}
                        min={fechaDesde || undefined} ariaLabel="Enviada hasta"
                        inputClassName="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
                      <input
                        type="text"
                        placeholder="Folio, institución, RUT o correo"
                        value={folioFilter}
                        onChange={(e) => setFolioFilter(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between mb-6 text-sm text-gray-600">
                    <span>
                      {totalPostulaciones} {totalPostulaciones === 1 ? "postulación" : "postulaciones"}
                      {hayFiltros ? " con los filtros aplicados" : ""}
                    </span>
                    {hayFiltros && (
                      <button onClick={limpiarFiltros} className="btn-enlace">
                        Limpiar filtros
                      </button>
                    )}
                  </div>

                  {postulaciones.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">
                      No hay postulaciones {hayFiltros ? 'con estos filtros' : 'para revisar'}
                    </p>
                  ) : (
                    <div className={`space-y-4 transition-opacity ${cargandoPostulaciones ? "opacity-50" : ""}`}>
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
                                {postulacion.codigo_folio && (
                                  <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-xs font-bold text-gray-700">
                                    {postulacion.codigo_folio}
                                  </span>
                                )}
                                <span>ID: {postulacion.id}</span>
                                <span>
                                  Enviada:{" "}
                                  {formatFechaHora(postulacion.fecha_postulacion) || "—"}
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
                                  title={postulacion.vencida_por_plazo ? "Decisión automática del sistema: no se corrigió dentro de los 15 días" : undefined}
                                >
                                  {etiquetaPostulacion(postulacion)}
                                </span>
                                {postulacion.estado === ESTADOS.EN_REVISION && postulacion.revisor_en_curso_nombre && (
                                  <span className="text-xs text-purple-800">
                                    {postulacion.revisor_en_curso_id === adminUser?.id
                                      ? "La está revisando usted"
                                      : `La revisa: ${postulacion.revisor_en_curso_nombre}`}
                                    {postulacion.revision_segundos != null && (
                                      <span className="block text-purple-600" title="Tiempo desde que se inició la revisión">
                                        ⏱ {tiempoTranscurrido(postulacion.revision_segundos)}
                                      </span>
                                    )}
                                  </span>
                                )}
                              </div>
                              <PlazoSubsanacion
                                fechaLimite={postulacion.fecha_limite_subsanacion}
                                diasRestantes={postulacion.dias_restantes_subsanacion}
                                className="mt-1"
                              />
                            </div>
                            <div className="flex gap-2">
                              {(adminUser?.is_superuser || adminUser?.can_create_admins) &&
                                ANULABLES.includes(postulacion.estado) && (
                                <button
                                  onClick={async () => {
                                    if (await anularConMotivo(Swal, adminAPI, postulacion.id)) cargarPostulaciones();
                                  }}
                                  className="btn btn-peligro"
                                  title="Solo el Inspector Jefe"
                                >
                                  Anular
                                </button>
                              )}
                              {revisionBloqueada(postulacion) ? (
                                <button
                                  disabled
                                  className="btn btn-secundario"
                                  title={`La está revisando ${postulacion.revisor_en_curso_nombre}: solo esa persona o el Inspector Jefe pueden continuarla`}
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                                  Bloqueada
                                </button>
                              ) : (
                                <button
                                  onClick={() =>
                                    handleReviewPostulacion(postulacion.id)
                                  }
                                  className={`btn ${postulacion.estado === ESTADOS.EN_REVISION ? "btn-continuar" : "btn-primario"}`}
                                  title={postulacion.estado === ESTADOS.EN_REVISION
                                    ? "Ya se abrió un formulario: falta la decisión" : "Abrir la postulación"}
                                >
                                  {postulacion.estado === ESTADOS.EN_REVISION ? "Continuar revisión" : "Revisar"}
                                </button>
                              )}
                              {(adminUser?.is_superuser || adminUser?.can_create_admins) &&
                                FINALES.includes(postulacion.estado) && (
                                <button
                                  onClick={() => handleArchivarPostulacion(postulacion)}
                                  className="btn btn-archivar"
                                  title="Último paso: pasa al Historial"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                                  Archivar
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {totalPaginas > 1 && (
                    <div className="flex items-center justify-center gap-4 mt-6">
                      <button
                        onClick={() => setPagina((n) => Math.max(1, n - 1))}
                        disabled={pagina <= 1 || cargandoPostulaciones}
                        className="btn btn-secundario"
                      >
                        Anterior
                      </button>
                      <span className="text-sm text-gray-600">Página {pagina} de {totalPaginas}</span>
                      <button
                        onClick={() => setPagina((n) => Math.min(totalPaginas, n + 1))}
                        disabled={pagina >= totalPaginas || cargandoPostulaciones}
                        className="btn btn-secundario"
                      >
                        Siguiente
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* POSTULANTES TAB (Inspector Jefe and superadmin, read only) */}
              {activeTab === "postulantes" && (adminUser?.is_superuser || adminUser?.can_create_admins) && (
                <TabPostulantes />
              )}

              {/* INSPECTORS TAB */}
              {(adminUser?.is_superuser || adminUser?.can_create_admins) &&
                activeTab === "inspectors" && (
                  <div>
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-2xl font-bold text-gray-800">
                        Gestión de revisores
                      </h2>
                      {adminUser?.can_create_admins && (
                        <button
                          onClick={handleCreateInspector}
                          className="btn btn-primario"
                        >
                          Crear revisor
                        </button>
                      )}
                    </div>

                    {inspectors.length === 0 ? (
                      <p className="text-center text-gray-500 py-8">
                        No hay revisores registrados
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {inspectors.map((inspector) => {
                          const isCurrentUser = inspector.id === adminUser?.id;

                          // Check if the current user has permission to modify this inspector
                          // Superadmin: everyone. Inspector Jefe: only the revisores
                          const esJefe = inspector.can_create_admins && !inspector.is_superuser;
                          const canModify =
                            !isCurrentUser &&
                            (adminUser?.is_superuser ||
                              (adminUser?.can_create_admins && !inspector.is_superuser && !esJefe));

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
                                        Superadministrador
                                      </span>
                                    )}
                                  </h3>

                                  <div className="flex space-x-4 text-sm text-gray-600 mt-1">
                                    <span>Correo: {inspector.email}</span>
                                    <span>RUT: {formatearRut(inspector.rut_completo)}</span>

                                    {inspector.can_create_admins &&
                                      !inspector.is_superuser && (
                                        <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs">
                                          Inspector Jefe
                                        </span>
                                      )}
                                    {!inspector.can_create_admins &&
                                      !inspector.is_superuser && (
                                        <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                                          Revisor
                                        </span>
                                      )}
                                  </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => navigate(`/admin/revisores/${inspector.id}`)}
                                    className="btn btn-secundario"
                                  >
                                    Ver perfil
                                  </button>
                                  {canModify ? (
                                    <button
                                      onClick={() =>
                                        handleToggleStatus(inspector.id)
                                      }
                                      className={`btn ${inspector.is_active ? "btn-peligro" : "btn-primario"}`}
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
