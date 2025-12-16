import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import { formsAPI } from "../../services/api";

const ListaPostulaciones = () => {
  const currentYear = new Date().getFullYear();
  const years = [currentYear, currentYear + 1];
  const navigate = useNavigate();

  const [concursos, setConcursos] = useState([]);
  const [misPostulaciones, setMisPostulaciones] = useState([]);
  const [activeTab, setActiveTab] = useState("concursos");
  const [filteredConcursos, setFilteredConcursos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [concursosConFormularios, setConcursosConFormularios] = useState([]);

  const [filters, setFilters] = useState({
    year: "",
    fondo: "",
    linea: "",
    modalidad: "",
    estado: "",
    searchText: "",
  });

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
        console.warn("Unexpected response format:", response.data);
        concursosList = [];
      }

      const activeConcursos = concursosList.filter(
        (concurso) =>
          concurso && (concurso.estado === "activo" || concurso.activo === true)
      );

      setConcursos(activeConcursos);
      setFilteredConcursos(activeConcursos);
    } catch (err) {
      console.error("Error fetching concursos:", err);
      setError("No se pudieron cargar los concursos. Intente nuevamente.");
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
        : [];
      const form2bData = Array.isArray(form2bResponse.data)
        ? form2bResponse.data
        : [];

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
        : [];

      // 👇 CHANGE: Use an Object/Map instead of a Set/Array
      const statusMap = {};

      postulacionesData.forEach((post) => {
        if (post.estado !== "borrador" && post.concurso) {
          // Store the ACTUAL status string ('aprobada', 'rechazada', etc.)
          statusMap[post.concurso.toString()] = post.estado;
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

      const form2aData = Array.isArray(form2aResponse.data)
        ? form2aResponse.data
        : [];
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
            estado: form.estado || "borrador",
          });
        }
      });

      const form2bData = Array.isArray(form2bResponse.data)
        ? form2bResponse.data
        : [];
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
            estado: form.estado || "borrador",
          });
        }
      });

      // --- DEFINING concursoIds HERE ---
      const concursoIds = Object.keys(formsByConcurso);

      if (concursoIds.length === 0) {
        setMisPostulaciones([]);
        setLoading(false);
        return;
      }

      const concursoPromises = concursoIds.map((id) =>
        api.get(`/concursos/${id}/`).catch((err) => {
          console.warn(`Could not fetch concurso ${id}:`, err);
          return { data: null };
        })
      );

      const concursoResponses = await Promise.all(concursoPromises);

      // --- NOW WE CAN USE concursoIds ---
      const result = concursoIds.map((id, index) => {
        const concursoInfo = concursoResponses[index]?.data;
        const formsForConcurso = formsByConcurso[id];

        const estado = calculateOverallStatus(formsForConcurso);

        // Define completed states for the check
        const terminalStates = [
          "enviada",
          "aprobada",
          "adjudicada",
          "rechazada",
        ];

        return {
          concurso_id: id,
          concurso_info: concursoInfo,
          estado: estado,
          form2a: formsForConcurso.form2a,
          form2b: formsForConcurso.form2b,
          form2a_count: formsForConcurso.form2a.length,
          form2b_count: formsForConcurso.form2b.length,
          // FIX: Check against terminal states
          form2a_completado: formsForConcurso.form2a.some((f) =>
            terminalStates.includes(f.estado)
          ),
          form2b_completado: formsForConcurso.form2b.some((f) =>
            terminalStates.includes(f.estado)
          ),
          form2a_borrador: formsForConcurso.form2a.some(
            (f) => f.estado === "borrador"
          ),
          form2b_borrador: formsForConcurso.form2b.some(
            (f) => f.estado === "borrador"
          ),
          form2a_subsanacion: formsForConcurso.form2a.some(
            (f) => f.estado === "subsanacion"
          ),
          form2b_subsanacion: formsForConcurso.form2b.some(
            (f) => f.estado === "subsanacion"
          ),
          total_forms:
            formsForConcurso.form2a.length + formsForConcurso.form2b.length,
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
    // 1. Priority: Check for Correction (Subsanacion)
    const hasSubsanacion =
      forms.form2a.some((f) => f.estado === "subsanacion") ||
      forms.form2b.some((f) => f.estado === "subsanacion");
    if (hasSubsanacion) return "subsanacion";

    // 2. Priority: Check for Final Decisions (Approved/Rejected)
    // If the backend set forms to 'aprobada', we return 'aprobada'
    const isApproved =
      forms.form2a.some((f) => ["aprobada", "adjudicada"].includes(f.estado)) ||
      forms.form2b.some((f) => ["aprobada", "adjudicada"].includes(f.estado));
    if (isApproved) return "aprobada";

    const isRejected =
      forms.form2a.some((f) => f.estado === "rechazada") ||
      forms.form2b.some((f) => f.estado === "rechazada");
    if (isRejected) return "rechazada";

    // 3. Priority: Check if Sent (Enviada)
    // We consider it "Enviada" if both forms are in any finished state (enviada, aprobada, etc.)
    const terminalStates = ["enviada", "aprobada", "adjudicada", "rechazada"];
    const form2aReady = forms.form2a.some((f) =>
      terminalStates.includes(f.estado)
    );
    const form2bReady = forms.form2b.some((f) =>
      terminalStates.includes(f.estado)
    );

    if (form2aReady && form2bReady) return "enviada";

    // 4. Default: Drafts or In Process
    const hasAnyBorrador =
      forms.form2a.some((f) => f.estado === "borrador") ||
      forms.form2b.some((f) => f.estado === "borrador");

    if (hasAnyBorrador) return "borrador";

    // If we have forms but none of the above matches, it's just started
    if (forms.form2a.length > 0 || forms.form2b.length > 0) return "en_proceso";

    return "no_iniciada";
  };

  const applyFilters = () => {
    let filtered = [...concursos];

    if (filters.fondo) {
      filtered = filtered.filter(
        (concurso) => concurso.fondo && concurso.fondo.includes(filters.fondo)
      );
    }

    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();
      filtered = filtered.filter(
        (concurso) =>
          concurso.nombre.toLowerCase().includes(searchLower) ||
          (concurso.descripcion &&
            concurso.descripcion.toLowerCase().includes(searchLower))
      );
    }

    setFilteredConcursos(filtered);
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

  const fondosUnicos = [
    ...new Set(concursos.map((c) => c.fondo).filter(Boolean)),
  ];

  const StatusBadge = ({ estado }) => {
    const config = {
      enviada: { color: "bg-green-100 text-green-800", text: "Enviada" },
      borrador: { color: "bg-yellow-100 text-yellow-800", text: "Borrador" },
      subsanacion: {
        color: "bg-orange-100 text-orange-800",
        text: "Corrección Requerida",
      },
      en_proceso: { color: "bg-blue-100 text-blue-800", text: "En Proceso" },
      revisando: {
        color: "bg-purple-100 text-purple-800",
        text: "En Revisión",
      },
      aprobada: { color: "bg-green-100 text-green-800", text: "Aprobada" },
      rechazada: { color: "bg-red-100 text-red-800", text: "Rechazada" },
      no_iniciada: { color: "bg-gray-100 text-gray-800", text: "No Iniciada" },
    };

    const statusConfig = config[estado] || config.no_iniciada;

    return (
      <span
        className={`px-3 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}
      >
        {statusConfig.text}
      </span>
    );
  };
  const getFormLabel = (isCompleted, isSubsanacion, isDraft) => {
    if (isSubsanacion)
      return (
        <span className="inline-flex items-center px-2 py-1 rounded text-xs bg-orange-100 text-orange-800 font-bold">
          Corregir
        </span>
      );
    if (isCompleted)
      return (
        <span className="inline-flex items-center px-2 py-1 rounded text-xs bg-green-100 text-green-800">
          Completado
        </span>
      );
    if (isDraft)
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

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="mb-8">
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
                  Sistemas de Postulaciones
                </p>
              </div>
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
              Concursos Abiertos
            </button>
            <button
              className={`font-medium pb-2 ${
                activeTab === "postulaciones"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-500 hover:text-gray-700"
              }`}
              onClick={() => setActiveTab("postulaciones")}
            >
              Mis Postulaciones
            </button>
            <button
              className="text-gray-500 hover:text-gray-700 font-medium"
              onClick={handleNavigation("/menu")}
            >
              Sistemas
            </button>
          </div>
        </div>

        {activeTab === "concursos" && (
          <>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Búsqueda de Concursos Abiertos
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Año Presupuestario
                  </label>
                  <select
                    value={filters.year}
                    onChange={(e) => handleFilterChange("year", e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Selección...</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fondo
                  </label>
                  <select
                    value={filters.fondo}
                    onChange={(e) =>
                      handleFilterChange("fondo", e.target.value)
                    }
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Todos los fondos</option>
                    {fondosUnicos.map((fondo) => (
                      <option key={fondo} value={fondo}>
                        {fondo}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Línea
                  </label>
                  <select
                    value={filters.linea}
                    onChange={(e) =>
                      handleFilterChange("linea", e.target.value)
                    }
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Selección...</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Modalidad
                  </label>
                  <select
                    value={filters.modalidad}
                    onChange={(e) =>
                      handleFilterChange("modalidad", e.target.value)
                    }
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Selección...</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Buscar por nombre o descripción
                </label>
                <input
                  type="text"
                  placeholder="Buscar concurso..."
                  value={filters.searchText}
                  onChange={(e) =>
                    handleFilterChange("searchText", e.target.value)
                  }
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  onClick={() =>
                    setFilters({
                      year: "",
                      fondo: "",
                      linea: "",
                      modalidad: "",
                      estado: "",
                      searchText: "",
                    })
                  }
                  className="text-sm text-gray-600 hover:text-gray-800 underline"
                >
                  Limpiar filtros
                </button>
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
                  className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
                >
                  Reintentar
                </button>
              </div>
            )}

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
                          Estado
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredConcursos.length === 0 ? (
                        <tr>
                          <td
                            colSpan="6"
                            className="px-6 py-12 text-center text-gray-500"
                          >
                            {concursos.length === 0
                              ? "No hay concursos disponibles en este momento."
                              : "No se encontraron concursos con los filtros aplicados."}
                          </td>
                        </tr>
                      ) : (
                        filteredConcursos.map((concurso) => {
                          const hasStarted = hasFormsStarted(concurso.id);
                          // Check if specifically completed
                          const myStatus =
                            completedConcursos[concurso.id.toString()];
                          const isCompleted = Boolean(myStatus);

                          return (
                            <tr key={concurso.id} className="hover:bg-gray-50">
                              <td className="px-6 py-4">
                                <div>
                                  <div className="font-medium text-gray-900">
                                    {concurso.nombre}
                                  </div>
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
                                {new Date(
                                  concurso.fecha_apertura
                                ).toLocaleDateString()}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                    new Date(concurso.fecha_cierre) < new Date()
                                      ? "bg-red-100 text-red-800"
                                      : "bg-green-100 text-green-800"
                                  }`}
                                >
                                  {new Date(
                                    concurso.fecha_cierre
                                  ).toLocaleDateString()}
                                </span>
                              </td>

                              {/* --- MODIFIED ESTADO COLUMN --- */}
                              <td className="px-6 py-4 whitespace-nowrap">
                                {isCompleted ? (
                                  // CHECK SPECIFIC STATUSES
                                  myStatus === "aprobada" ||
                                  myStatus === "adjudicada" ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200">
                                      <svg
                                        className="mr-1.5 h-2 w-2 text-green-400"
                                        fill="currentColor"
                                        viewBox="0 0 8 8"
                                      >
                                        <circle cx="4" cy="4" r="3" />
                                      </svg>
                                      Aprobada
                                    </span>
                                  ) : myStatus === "rechazada" ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200">
                                      <svg
                                        className="mr-1.5 h-2 w-2 text-red-400"
                                        fill="currentColor"
                                        viewBox="0 0 8 8"
                                      >
                                        <circle cx="4" cy="4" r="3" />
                                      </svg>
                                      Rechazada
                                    </span>
                                  ) : (
                                    // Default fallback for 'enviada'
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">
                                      <svg
                                        className="mr-1.5 h-2 w-2 text-blue-400"
                                        fill="currentColor"
                                        viewBox="0 0 8 8"
                                      >
                                        <circle cx="4" cy="4" r="3" />
                                      </svg>
                                      En Revisión
                                    </span>
                                  )
                                ) : hasStarted ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                                    En Proceso
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                    No Iniciado
                                  </span>
                                )}
                              </td>

                              {/* --- MODIFIED ACCIONES COLUMN --- */}
                              <td className="px-6 py-4 whitespace-nowrap">
                                {isCompleted ? (
                                  // 1. ACTION: COMPLETADO (Grey Box/Button)
                                  <span className="inline-block bg-gray-100 text-gray-500 font-medium py-2 px-4 rounded border border-gray-200 text-sm cursor-default select-none capitalize">
                                    {myStatus === "adjudicada"
                                      ? "Aprobada"
                                      : myStatus}
                                  </span>
                                ) : (
                                  // 2. ACTION: BUTTON (Postular / En Proceso)
                                  <button
                                    onClick={() => handlePostular(concurso.id)}
                                    className={`font-medium py-2 px-4 rounded transition-colors text-sm shadow-sm ${
                                      hasStarted
                                        ? "bg-yellow-500 hover:bg-yellow-600 text-white"
                                        : "bg-blue-600 hover:bg-blue-700 text-white"
                                    }`}
                                  >
                                    {hasStarted ? "Continuar" : "Postular"}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 text-sm text-gray-600">
                  Mostrando{" "}
                  <span className="font-semibold">
                    {filteredConcursos.length}
                  </span>{" "}
                  de <span className="font-semibold">{concursos.length}</span>{" "}
                  concursos activos
                </div>
              </>
            )}
          </>
        )}

        {activeTab === "postulaciones" && (
          <>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                Mis Postulaciones
              </h2>
              <p className="text-gray-600">
                Aquí puedes ver todos los concursos en los que has comenzado o
                enviado formularios.
              </p>
            </div>

            {loading && (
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
                  className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
                >
                  Reintentar
                </button>
              </div>
            )}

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
                        <td
                          colSpan="5"
                          className="px-6 py-12 text-center text-gray-500"
                        >
                          No tienes formularios iniciados. Postula a un concurso
                          para comenzar.
                        </td>
                      </tr>
                    ) : (
                      misPostulaciones.map((item) => {
                        const totalBorradores =
                          (item.form2a_borrador
                            ? item.form2a.filter((f) => f.estado === "borrador")
                                .length
                            : 0) +
                          (item.form2b_borrador
                            ? item.form2b.filter((f) => f.estado === "borrador")
                                .length
                            : 0);

                        return (
                          <tr
                            key={item.concurso_id}
                            className="hover:bg-gray-50"
                          >
                            <td className="px-6 py-4">
                              <div>
                                <div className="font-medium text-gray-900">
                                  {item.concurso_info?.nombre ||
                                    `Concurso ${item.concurso_id}`}
                                </div>
                                <div className="text-sm text-gray-500">
                                  ID: {item.concurso_id}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                {item.concurso_info?.fondo || "N/A"}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <StatusBadge estado={item.estado} />
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex space-x-2">
                                {/* FIX 2: Check for subsanacion in the table cell */}
                                <div className="flex items-center gap-1">
                                  <span className="text-gray-500 text-xs font-bold mr-1">
                                    2A:
                                  </span>
                                  {getFormLabel(
                                    item.form2a_completado,
                                    item.form2a_subsanacion,
                                    item.form2a_borrador,
                                    item.form2a_count
                                  )}
                                </div>
                                <div className="flex items-center gap-1">
                                  <span className="text-gray-500 text-xs font-bold mr-1">
                                    2B:
                                  </span>
                                  {getFormLabel(
                                    item.form2b_completado,
                                    item.form2b_subsanacion,
                                    item.form2b_borrador,
                                    item.form2b_count
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex space-x-2">
                                {item.estado === "borrador" ||
                                item.estado === "en_proceso" ||
                                item.estado === "subsanacion" ? (
                                  <button
                                    onClick={() =>
                                      navigate(
                                        `/postulacionmenu/${item.concurso_id}`
                                      )
                                    }
                                    className={`text-white font-medium py-2 px-4 rounded transition-colors text-sm ${
                                      item.estado === "subsanacion"
                                        ? "bg-yellow-500 hover:bg-orange-500"
                                        : "bg-blue-600 hover:bg-blue-700"
                                    }`}
                                  >
                                    {item.estado === "subsanacion"
                                      ? "Corregir"
                                      : item.estado === "borrador"
                                      ? "Continuar"
                                      : "Completar"}
                                  </button>
                                ) : [
                                    "enviada",
                                    "aprobada",
                                    "adjudicada",
                                    "rechazada",
                                  ].includes(item.estado) ? (
                                  <button
                                    onClick={() =>
                                      navigate(
                                        `/postulacionmenu/${item.concurso_id}`
                                      )
                                    }
                                    className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded transition-colors text-sm"
                                  >
                                    Ver
                                  </button>
                                ) : (
                                  <button
                                    onClick={() =>
                                      navigate(
                                        `/postulacionmenu/${item.concurso_id}`
                                      )
                                    }
                                    className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded transition-colors text-sm"
                                  >
                                    Comenzar
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && !error && misPostulaciones.length > 0 && (
              <div className="mt-4 text-sm text-gray-600">
                <div className="flex space-x-4">
                  <span>
                    Total:{" "}
                    <span className="font-semibold">
                      {misPostulaciones.length}
                    </span>{" "}
                    concursos con formularios
                  </span>
                  <span>
                    Enviados:{" "}
                    <span className="font-semibold text-green-600">
                      {
                        misPostulaciones.filter((p) => p.estado === "enviada")
                          .length
                      }
                    </span>
                  </span>
                  <span>
                    Borradores:{" "}
                    <span className="font-semibold text-yellow-600">
                      {
                        misPostulaciones.filter((p) => p.estado === "borrador")
                          .length
                      }
                    </span>
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "concursos" && filteredConcursos.length > 10 && (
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
            <p className="mb-2">
              Dirección Valparaíso: Plaza Sotomayor 233. Teléfono: (32) 232
              6400.
            </p>
            <p className="mb-2">
              Dirección Santiago: Ahumada 48, Piso 6. Santiago. Teléfono: (2)
              2618 9000 / 9001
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
