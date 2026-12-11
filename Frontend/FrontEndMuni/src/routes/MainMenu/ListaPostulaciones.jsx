import React, { useState, useEffect } from "react";
import { EstadoConcursoBadge } from "../../components/EstadoConcurso";
import { fueraDePlazo } from "../../constants/concursos";
import { useNavigate, useLocation } from "react-router-dom";
import api, { postulacionAPI } from "../../services/api";
import PlazoSubsanacion from "../../components/PlazoSubsanacion";
import { ESTADOS, EDITABLES, PRESENTADOS, ETIQUETA_VENCIDA, etiquetaEstado, estadoFormulario, esBorradorSinGuardar } from "../../constants/estados";
import { formatFecha, formatFechaHora } from "../../utils/formHelpers";

// UI-only states for concursos without a postulación yet (not postulación states)
const EN_PROCESO = "en_proceso";
const NO_INICIADA = "no_iniciada";
// Form states that count as a completed form (kept as before)
const FORM_COMPLETADO = [ESTADOS.ENVIADA, ESTADOS.ADMISIBLE, ESTADOS.NO_ADMISIBLE];

const ListaPostulaciones = () => {
  const currentYear = new Date().getFullYear();
  const years = [currentYear, currentYear + 1];
  const navigate = useNavigate();

  const [concursos, setConcursos] = useState([]);
  const [misPostulaciones, setMisPostulaciones] = useState([]);
  // Postulaciones of archived concursos go to the "Historial" tab
  const enHistorial = (p) => Boolean(p.en_historial || p.concurso_info?.archivado);
  const vigentes = misPostulaciones.filter((p) => !enHistorial(p));
  const historial = misPostulaciones.filter(enHistorial);
  // Inside "Mis Postulaciones": the current ones or their Historial
  const [verHistorial, setVerHistorial] = useState(false);
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(location.state?.tab || "concursos");
  const [filteredConcursos, setFilteredConcursos] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [concursosConFormularios, setConcursosConFormularios] = useState([]);

  const [filters, setFilters] = useState({
    year: "",
    tipo: "",
  });

  const [postulacionFolioFilter, setPostulacionFolioFilter] = useState("");

  useEffect(() => {
    if (activeTab === "concursos") {
      fetchConcursos();
      fetchExistingForms();
    } else if (activeTab === "postulaciones") {
      fetchMisPostulaciones();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "concursos") {
      applyFilters();
    }
  }, [filters, concursos]);

  const fetchConcursos = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/concursos/");

      let concursosList = [];

      if (Array.isArray(response.data)) {
        concursosList = response.data;
      } else if (response.data && Array.isArray(response.data.results)) {
        concursosList = response.data.results;
      } else if (response.data && typeof response.data === "object") {
        concursosList = [];
      }

      // Only the concursos receiving postulaciones now (the server sends just those;
      // a page left open past a closing date drops it on the next load)
      const activeConcursos = concursosList.filter(
        (concurso) => concurso && concurso.estado === "activo" && concurso.recibe_postulaciones !== false
      );

      setConcursos(activeConcursos);
      setFilteredConcursos(activeConcursos);
    } catch (err) {
      console.error("Error fetching concursos:", err);
      setError("No se pudieron cargar los concursos. Intenta nuevamente.");
      setConcursos([]);
      setFilteredConcursos([]);
    } finally {
      setLoading(false);
    }
  };

  // 1. ADD THIS NEW STATE
  const [completedConcursos, setCompletedConcursos] = useState([]);

  // 2. UPDATE THIS FUNCTION
  const fetchExistingForms = async () => {
    try {
      const [form2aResponse, form2bResponse, postulacionesResponse] =
        await Promise.all([
          api.get("/subvencion/form2a/").catch(() => ({ data: [] })),
          api.get("/subvencion/form2b/").catch(() => ({ data: [] })),
          api.get("/postulaciones/").catch(() => ({ data: [] })),
        ]);

      // Logic for "En Proceso" (Drafts)
      const form2aData = Array.isArray(form2aResponse.data)
        ? form2aResponse.data
        : (form2aResponse.data?.results || []);
      const form2bData = Array.isArray(form2bResponse.data)
        ? form2bResponse.data
        : (form2bResponse.data?.results || []);

      const startedIds = new Set();
      form2aData.forEach((form) => {
        if (form.concurso) startedIds.add(form.concurso.toString());
      });
      form2bData.forEach((form) => {
        if (form.concurso) startedIds.add(form.concurso.toString());
      });
      setConcursosConFormularios(Array.from(startedIds));

      // Logic for "Completado" (Sent/Approved/Rejected)
      const postulacionesData = Array.isArray(postulacionesResponse.data)
        ? postulacionesResponse.data
        : (postulacionesResponse.data?.results || []);

      // 👇 CHANGE: Use an Object/Map instead of a Set/Array
      const statusMap = {};

      postulacionesData.forEach((post) => {
        if (post.estado !== ESTADOS.BORRADOR && post.concurso) {
          // Store the ACTUAL status string (admisible, no_admisible, etc.)
          // "vencida": no admisible because the subsanación deadline passed (system, not a reviewer)
          statusMap[post.concurso.toString()] = post.vencida_por_plazo ? "vencida" : post.estado;
        }
      });

      setCompletedConcursos(statusMap); // Save the map
    } catch (error) {
      console.error("Error fetching existing data:", error);
    }
  };

  const fetchMisPostulaciones = async () => {
    setLoading(true);
    setError("");
    try {
      const [form2aResponse, form2bResponse] = await Promise.all([
        api.get("/subvencion/form2a/"),
        api.get("/subvencion/form2b/"),
      ]);

      const formsByConcurso = {};
      let postulacionesMap = {};

      try {
        const postRes = await postulacionAPI.getMyPostulaciones();
        const postList = postRes.data?.results || postRes.data || [];
        if (Array.isArray(postList)) {
          postList.filter((p) => !esBorradorSinGuardar(p)).forEach((p) => {
            const concursoId = p.concurso;
            if (!formsByConcurso[concursoId]) {
              formsByConcurso[concursoId] = {
                concurso_id: concursoId,
                form2a: [],
                form2b: [],
                concurso_info: null,
              };
            }
            postulacionesMap[String(p.concurso)] = {
              codigo_folio: p.codigo_folio || null,
              estado_real: p.estado || ESTADOS.BORRADOR,
              fecha_limite: p.fecha_limite_subsanacion,
              dias_restantes: p.dias_restantes_subsanacion,
              fecha_envio: p.fecha_envio,
              en_historial: p.en_historial,
              vencida_por_plazo: p.vencida_por_plazo,
            };
          });
        }
      } catch (err) {
        console.error("Error fetching postulaciones", err);
      }

      const form2aData = Array.isArray(form2aResponse.data)
        ? form2aResponse.data
        : (form2aResponse.data?.results || []);
      form2aData.forEach((form) => {
        if (form.concurso) {
          const concursoId = form.concurso;
          if (!formsByConcurso[concursoId]) {
            formsByConcurso[concursoId] = {
              concurso_id: concursoId,
              form2a: [],
              form2b: [],
              concurso_info: null,
            };
          }
          formsByConcurso[concursoId].form2a.push({
            id: form.id,
            estado: estadoFormulario(form) || ESTADOS.BORRADOR,
          });
        }
      });

      const form2bData = Array.isArray(form2bResponse.data)
        ? form2bResponse.data
        : (form2bResponse.data?.results || []);
      form2bData.forEach((form) => {
        if (form.concurso) {
          const concursoId = form.concurso;
          if (!formsByConcurso[concursoId]) {
            formsByConcurso[concursoId] = {
              concurso_id: concursoId,
              form2a: [],
              form2b: [],
              concurso_info: null,
            };
          }
          formsByConcurso[concursoId].form2b.push({
            id: form.id,
            estado: estadoFormulario(form) || ESTADOS.BORRADOR,
          });
        }
      });

      const concursoIds = Object.keys(formsByConcurso);

      if (concursoIds.length === 0) {
        setMisPostulaciones([]);
        setLoading(false);
        return;
      }

      const concursoPromises = concursoIds.map((id) =>
        api.get(`/concursos/${id}/`).catch(() => {
          return { data: null };
        })
      );

      // postulacionesAPI fetch was moved up

      const concursoResponses = await Promise.all(concursoPromises);

      const result = concursoIds.map((id, index) => {
        const concursoInfo = concursoResponses[index]?.data;
        const formsForConcurso = formsByConcurso[id];
        const postMeta = postulacionesMap[String(id)];

        const calculatedStatus = calculateOverallStatus(formsForConcurso);
        const estado = postMeta?.estado_real 
            ? postMeta.estado_real 
            : (calculatedStatus === ESTADOS.ENVIADA ? ESTADOS.BORRADOR : calculatedStatus);

        const terminalStates = FORM_COMPLETADO;

        return {
          concurso_id: id,
          concurso_info: concursoInfo,
          estado: estado,
          vencida_por_plazo: Boolean(postMeta?.vencida_por_plazo),
          form2a: formsForConcurso.form2a,
          form2b: formsForConcurso.form2b,
          form2a_count: formsForConcurso.form2a.length,
          form2b_count: formsForConcurso.form2b.length,
          form2a_completado: formsForConcurso.form2a.some((f) =>
            terminalStates.includes(f.estado)
          ),
          form2b_completado: formsForConcurso.form2b.some((f) =>
            terminalStates.includes(f.estado)
          ),
          form2a_borrador: formsForConcurso.form2a.some(
            (f) => f.estado === ESTADOS.BORRADOR
          ),
          form2b_borrador: formsForConcurso.form2b.some(
            (f) => f.estado === ESTADOS.BORRADOR
          ),
          form2a_subsanacion: formsForConcurso.form2a.some(
            (f) => f.estado === ESTADOS.REQUIERE_SUBSANACION
          ),
          form2b_subsanacion: formsForConcurso.form2b.some(
            (f) => f.estado === ESTADOS.REQUIERE_SUBSANACION
          ),
          total_forms:
            formsForConcurso.form2a.length + formsForConcurso.form2b.length,
          codigo_folio: postMeta?.codigo_folio || null,
          fecha_limite: postMeta?.fecha_limite || null,
          dias_restantes: postMeta?.dias_restantes,
          fecha_envio: postMeta?.fecha_envio || null,
          en_historial: Boolean(postMeta?.en_historial),
        };
      });

      result.sort((a, b) => {
        if (!a.concurso_info && !b.concurso_info) return 0;
        if (!a.concurso_info) return 1;
        if (!b.concurso_info) return -1;
        return a.concurso_info.nombre?.localeCompare(b.concurso_info.nombre);
      });

      setMisPostulaciones(result);
    } catch (err) {
      console.error("Error fetching mis postulaciones:", err);
      setError("No se pudieron cargar tus postulaciones.");
      setMisPostulaciones([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateOverallStatus = (forms) => {
    const tieneEstado = (estado) =>
      forms.form2a.some((f) => f.estado === estado) ||
      forms.form2b.some((f) => f.estado === estado);

    if (tieneEstado(ESTADOS.REQUIERE_SUBSANACION)) return ESTADOS.REQUIERE_SUBSANACION;
    if (tieneEstado(ESTADOS.ADMISIBLE)) return ESTADOS.ADMISIBLE;
    if (tieneEstado(ESTADOS.NO_ADMISIBLE)) return ESTADOS.NO_ADMISIBLE;

    const terminalStates = FORM_COMPLETADO;
    const form2aReady = forms.form2a.some((f) =>
      terminalStates.includes(f.estado)
    );
    const form2bReady = forms.form2b.some((f) =>
      terminalStates.includes(f.estado)
    );

    if (form2aReady && form2bReady) return ESTADOS.ENVIADA;

    if (tieneEstado(ESTADOS.BORRADOR)) return ESTADOS.BORRADOR;

    if (forms.form2a.length > 0 || forms.form2b.length > 0) return EN_PROCESO;

    return NO_INICIADA;
  };

  const applyFilters = () => {
    let filtered = [...concursos];

    if (filters.year) {
      filtered = filtered.filter((concurso) => {
        const year = new Date(concurso.fecha_apertura || concurso.fecha_creacion).getFullYear().toString();
        return year === filters.year;
      });
    }

    if (filters.tipo) {
      filtered = filtered.filter(
        (concurso) => concurso.tipo === filters.tipo
      );
    }

    setFilteredConcursos(filtered);
    setCurrentPage(1);
  };

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handlePostular = (concursoId) => {
    navigate(`/postulacionmenu/${concursoId}`);
  };

  const handleNavigation = (path) => (e) => {
    e.preventDefault();
    navigate(path);
  };

  const hasFormsStarted = (concursoId) => {
    return concursosConFormularios.includes(concursoId.toString());
  };

  const StatusBadge = ({ estado, vencida = false }) => {
    const colores = {
      [ESTADOS.ENVIADA]: "bg-green-100 text-green-800",
      [ESTADOS.BORRADOR]: "bg-yellow-100 text-yellow-800",
      [ESTADOS.REQUIERE_SUBSANACION]: "bg-orange-100 text-orange-800",
      [ESTADOS.EN_REVISION]: "bg-purple-100 text-purple-800",
      [ESTADOS.ADMISIBLE]: "bg-green-100 text-green-800",
      [ESTADOS.NO_ADMISIBLE]: "bg-red-100 text-red-800",
      [ESTADOS.ANULADA]: "bg-gray-200 text-gray-700",
      [EN_PROCESO]: "bg-blue-100 text-blue-800",
    };
    const textos = { [EN_PROCESO]: "En Proceso", [NO_INICIADA]: "No Iniciada" };

    const statusConfig = {
      color: colores[estado] || "bg-gray-100 text-gray-800",
      text: vencida ? ETIQUETA_VENCIDA : textos[estado] || (colores[estado] ? etiquetaEstado(estado) : textos[NO_INICIADA]),
    };

    return (
      <span
        className={`px-3 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}
      >
        {statusConfig.text}
      </span>
    );
  };
  const getFormLabel = (isCompleted, isSubsanacion, isDraft, count, overallEstado) => {
    // If the overall Postulacion is already sent, in review or resolved, 
    // force the UI to show 'Completado' even if the user bypassed form creation during testing.
    const isLockedState = overallEstado && !EDITABLES.includes(overallEstado);

    if (isSubsanacion)
      return (
        <span className="inline-flex items-center px-2 py-1 rounded text-xs bg-orange-100 text-orange-800 font-bold">
          Corregir
        </span>
      );
    if (isCompleted || isLockedState)
      return (
        <span className="inline-flex items-center px-2 py-1 rounded text-xs bg-green-100 text-green-800">
          Completado
        </span>
      );
    if (isDraft || (count && count > 0))
      return (
        <span className="inline-flex items-center px-2 py-1 rounded text-xs bg-yellow-100 text-yellow-800">
          Borrador
        </span>
      );
    return (
      <span className="inline-flex items-center px-2 py-1 rounded text-xs bg-gray-100 text-gray-800">
        No iniciado
      </span>
    );
  };

  const totalPages = Math.ceil(filteredConcursos.length / itemsPerPage);
  const paginatedConcursos = filteredConcursos.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="min-h-screen bg-gray-50 py-8">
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
                <p className="text-sm text-gray-600">
                  Sistemas de Postulaciones
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-center mb-8">
            <div className="pestanas">
              <button
                className={`pestana ${activeTab === "concursos" ? "pestana-activa" : ""}`}
                onClick={() => setActiveTab("concursos")}
              >
                Concursos Abiertos
              </button>
              <button
                className={`pestana ${activeTab === "postulaciones" ? "pestana-activa" : ""}`}
                onClick={() => setActiveTab("postulaciones")}
              >
                Mis Postulaciones
              </button>
              <button
                className="pestana flex items-center gap-2"
                onClick={handleNavigation("/menu")}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Volver
              </button>
            </div>
          </div>
        </div>

        {activeTab === "concursos" && (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <h2 className="text-base font-bold text-gray-800">
                  Filtrar Concursos
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <div className="w-full sm:w-auto">
                  <select
                    value={filters.year}
                    onChange={(e) => handleFilterChange("year", e.target.value)}
                    className="w-full sm:w-48 bg-gray-50 border border-gray-200 text-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  >
                    <option value="">Año Presupuestario...</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="w-full sm:w-auto">
                  <select
                    value={filters.tipo}
                    onChange={(e) =>
                      handleFilterChange("tipo", e.target.value)
                    }
                    className="w-full sm:w-48 bg-gray-50 border border-gray-200 text-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  >
                    <option value="">Tipo de Concurso...</option>
                    <option value="ordinario">Ordinario</option>
                    <option value="extraordinario">Extraordinario</option>
                  </select>
                </div>
                
                {(filters.year !== "" || filters.tipo !== "") && (
                  <button
                    onClick={() =>
                      setFilters({
                        year: "",
                        tipo: "",
                      })
                    }
                    className="text-sm text-gray-500 hover:text-red-600 transition-colors whitespace-nowrap"
                    title="Limpiar filtros"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {loading && (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Cargando concursos...</p>
              </div>
            )}

            {error && !loading && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-red-700">{error}</p>
                <button
                  onClick={fetchConcursos}
                  className="btn-enlace mt-2"
                >
                  Reintentar
                </button>
              </div>
            )}

            {!loading && !error && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {paginatedConcursos.length === 0 ? (
                    <div className="col-span-full bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-500 shadow-sm">
                      {concursos.length === 0
                        ? "No hay concursos disponibles en este momento."
                        : "No se encontraron concursos con los filtros aplicados."}
                    </div>
                  ) : (
                    paginatedConcursos.map((concurso) => {
                      const hasStarted = hasFormsStarted(concurso.id);
                      const marca = completedConcursos[concurso.id.toString()];
                      const vencida = marca === "vencida";
                      const myStatus = vencida ? ESTADOS.NO_ADMISIBLE : marca;
                      const isCompleted = Boolean(myStatus);

                      return (
                        <div key={concurso.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between hover:shadow-md transition-all relative overflow-hidden group">
                          {/* Accent Line */}
                          <div className={`absolute top-0 left-0 w-full h-1 ${concurso.tipo === 'extraordinario' ? 'bg-purple-500' : 'bg-blue-500'}`}></div>
                          
                          <div className="mb-4 mt-2">
                            <div className="flex justify-between items-start mb-3">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold ${concurso.tipo === 'extraordinario' ? 'bg-purple-50 text-purple-700 border border-purple-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                                {concurso.tipo === 'extraordinario' ? 'Fondo Extraordinario' : 'Fondo Ordinario'}
                              </span>
                              
                              <div>
                                {isCompleted ? (
                                  myStatus === ESTADOS.ADMISIBLE ? (
                                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-green-100 text-green-800 uppercase tracking-wide">{etiquetaEstado(ESTADOS.ADMISIBLE)}</span>
                                  ) : myStatus === ESTADOS.NO_ADMISIBLE ? (
                                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-red-100 text-red-800 uppercase tracking-wide">{vencida ? ETIQUETA_VENCIDA : etiquetaEstado(ESTADOS.NO_ADMISIBLE)}</span>
                                  ) : (
                                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-blue-100 text-blue-800 uppercase tracking-wide">En Revisión</span>
                                  )
                                ) : hasStarted ? (
                                  <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-yellow-100 text-yellow-800 uppercase tracking-wide">Borrador</span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-gray-100 text-gray-600 uppercase tracking-wide">No Iniciado</span>
                                )}
                              </div>
                            </div>
                            
                            <h3 className="text-lg font-bold text-gray-900 leading-tight mb-2 group-hover:text-blue-700 transition-colors">
                              {concurso.nombre}
                            </h3>
                            {concurso.fondo && (
                              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{concurso.fondo}</p>
                            )}
                            <p className="text-sm text-gray-600 line-clamp-3">
                              {concurso.descripcion}
                            </p>
                          </div>
                          
                          <div className="mt-4 pt-4 border-t border-gray-100">
                            <div className="flex justify-between items-center text-xs text-gray-500 mb-4">
                              <div>
                                <span className="block font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Apertura</span>
                                <span className="font-medium text-gray-800">{formatFecha(concurso.fecha_apertura)}</span>
                              </div>
                              <div className="text-right">
                                <span className="block font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Cierre</span>
                                <span className={`font-medium ${new Date(concurso.fecha_cierre) < new Date() ? "text-red-600" : "text-gray-800"}`}>
                                  {formatFecha(concurso.fecha_cierre)}
                                </span>
                              </div>
                            </div>

                            <div className="w-full">
                              {isCompleted ? (
                                <span className="block w-full text-center bg-gray-50 text-gray-500 font-semibold py-2.5 rounded-lg border border-gray-200 text-sm cursor-default select-none capitalize">
                                  {vencida ? ETIQUETA_VENCIDA : etiquetaEstado(myStatus)}
                                </span>
                              ) : (
                                <button
                                  onClick={() => handlePostular(concurso.id)}
                                  className="btn btn-primario btn-grande block w-full text-center"
                                >
                                  {hasStarted ? "Continuar Postulación" : "Comenzar Postulación"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-4 text-sm text-gray-600">
                  Mostrando{" "}
                  <span className="font-semibold">
                    {filteredConcursos.length}
                  </span>{" "}
                  de <span className="font-semibold">{concursos.length}</span>{" "}
                  concursos abiertos
                </div>
              </>
            )}
          </>
        )}

        {activeTab === "postulaciones" && (
          <>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-800 mb-1">
                  Mis Postulaciones{verHistorial && <span className="text-gray-500 font-semibold"> · Historial</span>}
                </h2>
                <p className="text-gray-600 text-sm">
                  {verHistorial
                    ? "Postulaciones de concursos ya terminados y archivados por la municipalidad, por año. Puedes revisar su resultado y lo que enviaste."
                    : "Aquí puedes ver y gestionar todos los concursos en los que has iniciado formularios."}
                </p>
                <div className="pestanas mt-3" role="tablist" aria-label="Vista de mis postulaciones">
                  {[[false, "Vigentes", vigentes.length], [true, "Historial", historial.length]].map(([valor, texto, n]) => (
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
                      {!loading && <span className="text-xs font-normal text-gray-500">({n})</span>}
                    </button>
                  ))}
                </div>
              </div>

              {/* Folio Filter for Mis Postulaciones */}
              {!verHistorial && (
              <div className="w-full md:w-72 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={postulacionFolioFilter}
                  onChange={(e) => setPostulacionFolioFilter(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-lg pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all shadow-sm"
                  placeholder="Buscar por N° Folio..."
                />
              </div>
              )}
            </div>

            {!verHistorial && loading && (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">
                  Cargando tus postulaciones...
                </p>
              </div>
            )}

            {error && !loading && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-red-700">{error}</p>
                <button
                  onClick={fetchMisPostulaciones}
                  className="btn-enlace mt-2"
                >
                  Reintentar
                </button>
              </div>
            )}

            {!verHistorial && !loading && !error && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {vigentes.length === 0 ? (
                  <div className="col-span-full bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-500 shadow-sm">
                    {historial.length > 0
                      ? "No tienes postulaciones vigentes. Las de concursos terminados están en el Historial."
                      : "No tienes formularios iniciados. Postula a un concurso para comenzar."}
                  </div>
                ) : (
                  vigentes
                    .filter(
                      (item) =>
                        postulacionFolioFilter.trim() === "" ||
                        (item.codigo_folio &&
                          item.codigo_folio
                            .toLowerCase()
                            .includes(postulacionFolioFilter.toLowerCase().trim()))
                    )
                    .map((item) => {
                      return (
                        <div
                          key={item.concurso_id}
                          className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group"
                        >
                          {/* Accent Line for Status */}
                          <div
                            className={`absolute top-0 left-0 w-full h-1 ${
                              item.estado === ESTADOS.REQUIERE_SUBSANACION
                                ? "bg-orange-500"
                                : item.estado === ESTADOS.BORRADOR || item.estado === EN_PROCESO
                                ? "bg-yellow-500"
                                : item.estado === ESTADOS.ADMISIBLE
                                ? "bg-green-500"
                                : item.estado === ESTADOS.ANULADA
                                ? "bg-gray-400"
                                : item.estado === ESTADOS.NO_ADMISIBLE
                                ? "bg-red-500"
                                : "bg-blue-500"
                            }`}
                          ></div>

                          <div className="mb-4 mt-2">
                            <div className="flex justify-between items-start mb-3">
                              <span className="font-mono bg-gray-100 px-2.5 py-1 rounded-md text-xs font-bold text-gray-700 tracking-wider">
                                {item.codigo_folio || "SIN FOLIO"}
                              </span>
                              <StatusBadge estado={item.estado} vencida={item.vencida_por_plazo} />
                            </div>

                            <h3 className="text-lg font-bold text-gray-900 leading-tight mb-1 group-hover:text-blue-700 transition-colors">
                              {item.concurso_info?.nombre || `Concurso ${item.concurso_id}`}
                            </h3>
                            <p className="text-xs text-gray-500 mb-4">
                              ID Concurso: {item.concurso_id}
                            </p>
                            <div className="mb-4">
                              <EstadoConcursoBadge estado={item.concurso_info?.estado} prefijo="Concurso: " />
                            </div>
                            {item.fecha_envio && (
                              <p className="text-sm text-gray-600 mb-4">
                                Enviada el <strong>{formatFechaHora(item.fecha_envio).replace(" ", " a las ")}</strong>
                              </p>
                            )}
                            <PlazoSubsanacion
                              fechaLimite={item.fecha_limite}
                              diasRestantes={item.dias_restantes}
                              className="mb-4"
                            />

                            <div className="flex space-x-3 bg-gray-50 rounded-lg p-3 border border-gray-100">
                              <div className="flex items-center gap-1.5 flex-1">
                                <span className="text-gray-500 text-xs font-bold uppercase">
                                  2A:
                                </span>
                                {getFormLabel(
                                  item.form2a_completado,
                                  item.form2a_subsanacion,
                                  item.form2a_borrador,
                                  item.form2a_count,
                                  item.estado
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 flex-1 border-l border-gray-200 pl-3">
                                <span className="text-gray-500 text-xs font-bold uppercase">
                                  2B:
                                </span>
                                {getFormLabel(
                                  item.form2b_completado,
                                  item.form2b_subsanacion,
                                  item.form2b_borrador,
                                  item.form2b_count,
                                  item.estado
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-4 border-t border-gray-100 w-full">
                            {(item.estado === ESTADOS.BORRADOR || item.estado === EN_PROCESO) && fueraDePlazo(item.concurso_info) ? (
                              // An unsent draft of a concurso outside its dates can't be saved or sent
                              <>
                                <p className="text-xs text-gray-600 mb-3">
                                  {fueraDePlazo(item.concurso_info) === "antes"
                                    ? `El concurso recibe postulaciones desde el ${formatFecha(item.concurso_info.fecha_apertura)}.`
                                    : `El plazo cerró el ${formatFecha(item.concurso_info.fecha_cierre)}: esta postulación ya no se puede enviar.`}
                                </p>
                                <button
                                  onClick={() => navigate(`/postulacionmenu/${item.concurso_id}`)}
                                  className="btn btn-secundario btn-grande block w-full text-center"
                                >
                                  Ver Detalle
                                </button>
                              </>
                            ) : EDITABLES.includes(item.estado) || item.estado === EN_PROCESO ? (
                              <button
                                onClick={() => navigate(`/postulacionmenu/${item.concurso_id}`)}
                                className="btn btn-primario btn-grande block w-full text-center"
                              >
                                {item.estado === ESTADOS.REQUIERE_SUBSANACION
                                  ? "Corregir Formularios"
                                  : item.estado === ESTADOS.BORRADOR
                                  ? "Continuar Postulación"
                                  : "Completar Postulación"}
                              </button>
                            ) : PRESENTADOS.includes(item.estado) || item.estado === ESTADOS.ANULADA ? (
                              <button
                                onClick={() => navigate(`/postulacionmenu/${item.concurso_id}`)}
                                className="btn btn-secundario btn-grande block w-full text-center"
                              >
                                Ver Detalle
                              </button>
                            ) : (
                              <button
                                onClick={() => navigate(`/postulacionmenu/${item.concurso_id}`)}
                                className="btn btn-primario btn-grande block w-full text-center"
                              >
                                Comenzar
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            )}

            {!verHistorial && !loading && !error && vigentes.length > 0 && (
              <div className="mt-4 text-sm text-gray-600">
                <div className="flex space-x-4">
                  <span>
                    Total:{" "}
                    <span className="font-semibold">
                      {vigentes.length}
                    </span>{" "}
                    concursos con formularios
                  </span>
                  <span>
                    Enviados:{" "}
                    <span className="font-semibold text-green-600">
                      {
                        vigentes.filter((p) => p.estado === ESTADOS.ENVIADA)
                          .length
                      }
                    </span>
                  </span>
                  <span>
                    Borradores:{" "}
                    <span className="font-semibold text-yellow-600">
                      {
                        vigentes.filter((p) => p.estado === ESTADOS.BORRADOR)
                          .length
                      }
                    </span>
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "postulaciones" && verHistorial && !error && (
          <>
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Cargando tu historial...</p>
              </div>
            ) : historial.length === 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-500 shadow-sm">
                Todavía no tienes postulaciones en el historial. Aquí aparecerán cuando la municipalidad archive un concurso terminado.
              </div>
            ) : (
              [...new Set(historial.map((p) => p.concurso_info?.anio))]
                .sort((a, b) => b - a)
                .map((anio) => (
                  <section key={anio} className="mb-8">
                    <h3 className="text-lg font-bold text-gray-800 mb-3">{anio}</h3>
                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="text-left text-gray-500 border-b bg-gray-50">
                            <th className="py-3 px-4 font-medium">Concurso</th>
                            <th className="py-3 px-4 font-medium">Folio</th>
                            <th className="py-3 px-4 font-medium">Resultado</th>
                            <th className="py-3 px-4 font-medium">Enviada</th>
                            <th className="py-3 px-4 font-medium"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {historial
                            .filter((item) => item.concurso_info?.anio === anio)
                            .map((item) => (
                              <tr key={item.concurso_id} className="border-b last:border-0 hover:bg-gray-50">
                                <td className="py-3 px-4 font-medium text-gray-900">{item.concurso_info?.nombre}</td>
                                <td className="py-3 px-4 font-mono text-xs">{item.codigo_folio || "—"}</td>
                                <td className="py-3 px-4">
                                  {item.estado === ESTADOS.BORRADOR ? (
                                    <span className="text-xs text-gray-500">No enviada</span>
                                  ) : (
                                    <StatusBadge estado={item.estado} vencida={item.vencida_por_plazo} />
                                  )}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">{formatFechaHora(item.fecha_envio) || "—"}</td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() => navigate(`/postulacionmenu/${item.concurso_id}`)}
                                    className="btn btn-secundario whitespace-nowrap"
                                  >
                                    Ver detalle
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))
            )}
          </>
        )}

        {activeTab === "concursos" && totalPages > 1 && (
          <div className="flex justify-center items-center space-x-2 mt-6">
            <button 
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              className="btn btn-secundario btn-chico">
              Inicio
            </button>
            <button 
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="btn btn-secundario btn-chico">
              Anterior
            </button>
            <span className="text-sm text-gray-600 font-medium px-2">
              Página {currentPage} de {totalPages}
            </span>
            <button 
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="btn btn-secundario btn-chico">
              Siguiente
            </button>
            <button 
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              className="btn btn-secundario btn-chico">
              Fin
            </button>
          </div>
        )}
      </div>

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
            <p className="mb-2">
              Dirección: Avenida Rafael Sotomayor #415. Teléfono: +56 43 238 0004
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ListaPostulaciones;
