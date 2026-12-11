import React, { useState, useEffect } from "react";
import CampoFecha from "../../components/forms/CampoFecha";
import { useNavigate } from "react-router-dom";
import { analyticsAPI, adminAPI } from "../../services/api";
import { ESTADOS, LISTA_ESTADOS, etiquetaEstado } from "../../constants/estados";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, Label,
  Area, AreaChart,
} from "recharts";
import { formatFecha, formatFechaHora } from "../../utils/formHelpers";
import AnaliticaPostulantes from "./analitica/AnaliticaPostulantes";
import AnaliticaRevisores from "./analitica/AnaliticaRevisores";
import { duracion, cantidad } from "./analitica/formato";

const VISTAS = [
  { key: "general", label: "General" },
  { key: "revisores", label: "Revisores" },
  { key: "postulantes", label: "Postulantes" },
];

// Corporate / Municipal aligned modern palette
const STATUS_COLORS = {
  [ESTADOS.BORRADOR]: "#64748B",             // Slate 500 (Soft neutral)
  [ESTADOS.ENVIADA]: "#0EA5E9",              // Sky 500 (Municipal blue)
  [ESTADOS.EN_REVISION]: "#F59E0B",          // Amber 500 (Warm yellow/gold)
  [ESTADOS.ADMISIBLE]: "#10B981",            // Emerald 500 (Clean green)
  [ESTADOS.NO_ADMISIBLE]: "#F43F5E",         // Rose 500 (Soft red)
  [ESTADOS.REQUIERE_SUBSANACION]: "#8B5CF6", // Violet 500 (Distinct purple)
  [ESTADOS.ANULADA]: "#9CA3AF",              // Gray 400 (Withdrawn)
};

const AnalyticsDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [porConcurso, setPorConcurso] = useState([]);
  const [statusDist, setStatusDist] = useState([]);
  const [timelineData, setTimelineData] = useState([]);
  const [formInsights, setFormInsights] = useState(null);
  const [concursos, setConcursos] = useState([]);
  const [filterConcurso, setFilterConcurso] = useState("");
  const [filterYears, setFilterYears] = useState([]); // Array for multi-select
  const [filterFechaDesde, setFilterFechaDesde] = useState("");
  const [filterFechaHasta, setFilterFechaHasta] = useState("");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);
  const [vista, setVista] = useState("general");
  // The analytics is only for the Inspector Jefe and the superadmin
  const adminUser = JSON.parse(localStorage.getItem("admin_user") || "null");
  const puedeVer = Boolean(adminUser?.is_superuser || adminUser?.can_create_admins);

  // Modal State
  const [modalState, setModalState] = useState({ open: false, title: '', estado: '' });
  const [modalData, setModalData] = useState([]);
  const [modalTotal, setModalTotal] = useState(0);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // The postulaciones of a slice: the analytics endpoint applies the same filters as the
  // chart (dates and years of creation), so the list has exactly what the slice counted
  const handlePieClick = async (entry) => {
    setModalState({ open: true, title: `Postulaciones - ${entry.label}`, estado: entry.estado });
    setModalLoading(true);
    setModalError("");
    setModalData([]);
    try {
      const params = { estado: entry.estado };
      if (filterConcurso) params.concurso = filterConcurso;
      if (filterYears.length > 0) params.years = filterYears.join(",");
      if (filterFechaDesde) params.fecha_desde = filterFechaDesde;
      if (filterFechaHasta) params.fecha_hasta = filterFechaHasta;
      const result = await analyticsAPI.getPostulacionesDelGrafico(params);
      setModalData(result?.resultados || []);
      setModalTotal(result?.total || 0);
    } catch (err) {
      console.error("Error fetching postulaciones for modal:", err);
      setModalError("No se pudieron cargar las postulaciones. Intente de nuevo.");
    } finally {
      setModalLoading(false);
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (filterConcurso) params.concurso = filterConcurso;
      if (filterYears.length > 0) params.years = filterYears.join(",");
      if (filterFechaDesde) params.fecha_desde = filterFechaDesde;
      if (filterFechaHasta) params.fecha_hasta = filterFechaHasta;

      const [dashData, concursoData, statusData, timeData, insightsData, concursosData] =
        await Promise.all([
          analyticsAPI.getDashboard(params),
          analyticsAPI.getPostulacionesPorConcurso(params),
          analyticsAPI.getStatusDistribution(params),
          analyticsAPI.getTimeline(params),
          analyticsAPI.getFormInsights(params),
          adminAPI.getConcursos(),
        ]);
      setDashboard(dashData);
      setPorConcurso(concursoData);
      setStatusDist(statusData);
      setTimelineData(timeData);
      setFormInsights(insightsData);
      const cData = concursosData?.results || concursosData;
      setConcursos(Array.isArray(cData) ? cData : []);
    } catch (error) {
      console.error("Error loading analytics:", error);
      setError("No se pudieron cargar las analíticas. Verifique su conexión e intente de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  // Add an effect to reload data when filters change
  useEffect(() => {
    if (puedeVer) loadAllData();
  }, [filterConcurso, filterYears, filterFechaDesde, filterFechaHasta]);

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const params = {};
      if (filterConcurso) params.concurso = filterConcurso;
      if (filterYears.length > 0) params.years = filterYears.join(",");
      if (filterFechaDesde) params.fecha_desde = filterFechaDesde;
      if (filterFechaHasta) params.fecha_hasta = filterFechaHasta;
      const response = await analyticsAPI.exportCSV(params);
      const blob = new Blob([response.data], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "postulaciones_export.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error exporting CSV:", error);
    } finally {
      setExporting(false);
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const params = {};
      if (filterConcurso) params.concurso = filterConcurso;
      if (filterYears.length > 0) params.years = filterYears.join(",");
      if (filterFechaDesde) params.fecha_desde = filterFechaDesde;
      if (filterFechaHasta) params.fecha_hasta = filterFechaHasta;
      const response = await analyticsAPI.exportExcel(params);
      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "postulaciones_reporte.xlsx");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error exporting Excel:", error);
    } finally {
      setExporting(false);
    }
  };

  const handleLogout = async () => {
    await adminAPI.logout();
    navigate("/admin");
  };

  const handleMultiSelectToggle = (value, state, setState) => {
    if (state.includes(value)) {
      setState(state.filter(item => item !== value));
    } else {
      setState([...state, value]);
    }
  };

  // Generate an array of years from 2025 to current year + 2
  const currentYear = new Date().getFullYear();
  const availableYears = Array.from({ length: (currentYear + 2) - 2025 + 1 }, (_, i) => 2025 + i);

  const ESTADOS_OPCIONES = LISTA_ESTADOS.map((value) => ({ value, label: etiquetaEstado(value) }));

  // Same filters for the three tabs
  const filtros = {};
  if (filterConcurso) filtros.concurso = filterConcurso;
  if (filterYears.length > 0) filtros.years = filterYears.join(",");
  if (filterFechaDesde) filtros.fecha_desde = filterFechaDesde;
  if (filterFechaHasta) filtros.fecha_hasta = filterFechaHasta;

  if (!puedeVer) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
        <div className="text-center max-w-sm bg-white border border-gray-200 rounded-xl p-8 shadow-sm">
          <p className="text-gray-800 font-medium mb-1">Sin acceso a la analítica</p>
          <p className="text-gray-500 text-sm mb-5">El Panel Analítico solo está disponible para el Inspector Jefe y el superadministrador.</p>
          <button onClick={() => navigate("/admin/dashboard")} className="btn btn-secundario">
            ← Volver al Panel
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-gray-300 border-t-gray-700 mx-auto mb-4"></div>
          <p className="text-gray-500 text-sm tracking-wide uppercase">Cargando datos...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center max-w-sm">
          <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
          </div>
          <p className="text-gray-800 font-medium mb-1">Error al cargar datos</p>
          <p className="text-gray-500 text-sm mb-5">{error}</p>
          <button onClick={loadAllData} className="btn btn-primario">
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const tasaAdmisibilidad = dashboard?.tasa_admisibilidad || 0;
  const tasaNoAdmisibilidad = dashboard?.tasa_no_admisibilidad || 0;

  // Perfect Math Logic for the Funnel
  const enviadas = dashboard?.enviadas_pendientes || 0;
  const enRevision = dashboard?.en_revision || 0;
  const subsanacion = dashboard?.requiere_subsanacion || 0;
  const admisibles = dashboard?.admisibles || 0;
  const noAdmisibles = dashboard?.no_admisibles || 0;

  const porRevisar = enviadas + enRevision; // Todo lo que la Muni tiene que mirar
  const totalEvaluadas = admisibles + noAdmisibles; // Todo lo que ya tiene dictamen de admisibilidad
  const totalRecibidas = porRevisar + subsanacion + totalEvaluadas; // El 100% de lo que entró a la Muni (excluye borradores)

  // Índice de errores: received postulaciones that needed a subsanación at least once
  // (the server counts it from the history, also the ones already corrected)
  const tasaErrores = Math.round(dashboard?.tasa_errores || 0);
  // The chart's center shows the sum of its slices (drafts and annulled ones included)
  const totalGrafico = statusDist.reduce((suma, d) => suma + (d.count || 0), 0);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* ── HEADER ── */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <img src="/images/1-logo-muniarica-vertical-azul.png" alt="Logo" className="h-14 w-auto" />
              <div className="border-l border-gray-300 pl-4">
                <h1 className="text-lg font-semibold text-gray-900 tracking-tight">Panel Analítico</h1>
                <p className="text-xs text-gray-500">SECPLAN — Municipalidad de Arica</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button 
                onClick={() => navigate("/admin/dashboard")} 
                className="btn btn-secundario"
              >
                ← Volver al Panel
              </button>
              <button 
                onClick={handleLogout} 
                className="btn btn-secundario"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-5">

        {/* ── ROW 0: INTERACTIVE FILTERS ── */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
            <div>
              <h3 className="text-lg font-bold text-gray-800 tracking-tight">Filtros de Análisis</h3>
              <p className="text-sm text-gray-500 mt-1">
                Refine los datos del panel en tiempo real. Los años y las fechas cuentan desde que se creó cada postulación.
              </p>
            </div>
            <div className="flex gap-2">
                <button onClick={handleExportCSV} disabled={exporting}
                  className="btn btn-secundario flex items-center space-x-2">
                  <span>{exporting ? "Generando..." : "Descargar CSV"}</span>
                </button>
                <button onClick={handleExportExcel} disabled={exporting}
                  className="btn btn-secundario flex items-center space-x-2">
                  <span>{exporting ? "Generando..." : "Descargar Reporte Excel"}</span>
                </button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Años</label>
              <div className="pestanas">
                 {availableYears.map(year => (
                    <button 
                      key={year} 
                      onClick={() => handleMultiSelectToggle(year, filterYears, setFilterYears)}
                      className={`pestana ${filterYears.includes(year) ? "pestana-activa" : ""}`}
                    >
                      {year}
                    </button>
                 ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Rango de Fechas</label>
              <div className="flex items-center space-x-2">
                <CampoFecha value={filterFechaDesde} onChange={(value) => setFilterFechaDesde(value)}
                  max={filterFechaHasta || undefined} ariaLabel="Fecha desde" placeholder="Desde" className="w-full"
                  inputClassName="px-3 py-1.5 border rounded-md text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none" />
                <span className="text-gray-400">-</span>
                <CampoFecha value={filterFechaHasta} onChange={(value) => setFilterFechaHasta(value)}
                  min={filterFechaDesde || undefined} ariaLabel="Fecha hasta" placeholder="Hasta" className="w-full"
                  inputClassName="px-3 py-1.5 border rounded-md text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none" />
              </div>
            </div>
          </div>
          
          <div className="border-t border-gray-100 pt-5">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Concurso Específico</label>
            <select value={filterConcurso} onChange={(e) => setFilterConcurso(e.target.value)}
              className="w-full max-w-md px-4 py-2 border border-gray-300 rounded-md text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none bg-gray-50 hover:bg-white cursor-pointer">
              <option value="">Todos los Concursos</option>
              {concursos.map((c) => (<option key={c.id} value={c.id}>{c.nombre}</option>))}
            </select>
          </div>
        </div>


        {/* ── TABS: General | Postulantes | Revisores ── */}
        <div className="pestanas" role="tablist">
          {VISTAS.map((v) => (
            <button
              key={v.key}
              role="tab"
              aria-selected={vista === v.key}
              onClick={() => setVista(v.key)}
              className={`pestana ${vista === v.key ? "pestana-activa" : ""}`}
            >
              {v.label}
            </button>
          ))}
        </div>

        {vista === "postulantes" && <AnaliticaPostulantes params={filtros} />}
        {vista === "revisores" && <AnaliticaRevisores params={filtros} />}

        {vista === "general" && (<>
        {/* ── ROW 1: HERO DASHBOARD (Doughnut + KPIs) ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          
          {/* MAIN GRAPHIC: Status Distribution */}
          <div className="xl:col-span-1 bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex flex-col items-center justify-center">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-2 w-full text-center">Distribución de Estados</h3>
            {statusDist.length > 0 ? (
              <div className="w-full" style={{ height: '280px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusDist} cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={2} dataKey="count" nameKey="label"
                      label={({ percent }) => percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : null}
                      labelLine={false}
                    >
                      {statusDist.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={STATUS_COLORS[entry.estado] || "#6B7280"} 
                          onClick={() => handlePieClick(entry)}
                          style={{ cursor: "pointer" }}
                          className="hover:opacity-80 transition-opacity"
                        />
                      ))}
                      <Label value={totalGrafico} position="center" style={{ fontSize: '36px', fontWeight: 'bold', fill: '#1F2937' }} />
                      <Label value="TOTAL" position="center" dy={24} style={{ fontSize: '10px', fontWeight: 'bold', fill: '#6B7280', letterSpacing: '0.05em' }} />
                    </Pie>
                    <Tooltip formatter={(value, name) => [value, name]} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)", fontSize: "13px" }} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[280px] w-full flex items-center justify-center text-gray-400 text-sm bg-gray-50 rounded-lg">Sin datos</div>
            )}
          </div>

          {/* PRIORITY KPIs */}
          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Total Recibidas */}
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-5 border-l-4 border-l-sky-500 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md cursor-default flex flex-col justify-center">
              <p className="text-xs font-semibold text-sky-800 uppercase tracking-wide mb-2">Total Recibidas</p>
              <p className="text-4xl font-bold text-gray-900 tabular-nums">{totalRecibidas}</p>
              <p className="text-xs text-sky-700 mt-1">trámites ingresados a la Muni</p>
            </div>
            {/* Por Revisar */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 border-l-4 border-l-amber-500 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md cursor-default flex flex-col justify-center">
              <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide mb-2">Pendientes de Acción</p>
              <p className="text-4xl font-bold text-gray-900 tabular-nums">{porRevisar}</p>
              <p className="text-xs text-amber-700 mt-1">esperando evaluación</p>
            </div>
            {/* Tiempo Promedio (Velocidad de Revisión) */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 border-l-4 border-l-slate-500 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md cursor-default flex flex-col justify-center">
              <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide mb-2">Velocidad de Revisión</p>
              <p className="text-4xl font-bold text-gray-900 tabular-nums">{duracion(dashboard?.promedio_revision_horas)}</p>
              <p className="text-xs text-slate-600 mt-1">desde que el revisor abre la postulación hasta su decisión{dashboard?.revisiones_medidas ? ` (${cantidad(dashboard.revisiones_medidas, "revisión", "revisiones")})` : ""}</p>
            </div>
            {/* Tasa de Admisibilidad */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 border-l-4 border-l-emerald-500 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md cursor-default flex flex-col justify-center">
              <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wide mb-1">Tasa de Admisibilidad</p>
              <div className="flex items-end gap-2">
                <p className="text-4xl font-bold text-emerald-600 tabular-nums leading-none">{tasaAdmisibilidad}%</p>
                <p className="text-xs text-emerald-700 mb-1">del total evaluado</p>
              </div>
            </div>
            {/* Tasa de No Admisibilidad */}
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-5 border-l-4 border-l-rose-500 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md cursor-default flex flex-col justify-center">
              <p className="text-xs font-semibold text-rose-800 uppercase tracking-wide mb-1">Tasa de No Admisibilidad</p>
              <div className="flex items-end gap-2">
                <p className="text-4xl font-bold text-rose-600 tabular-nums leading-none">{tasaNoAdmisibilidad}%</p>
                <p className="text-xs text-rose-700 mb-1">del total evaluado</p>
              </div>
            </div>
            {/* Índice de Errores */}
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-5 border-l-4 border-l-orange-500 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md cursor-default flex flex-col justify-center">
              <p className="text-xs font-semibold text-orange-800 uppercase tracking-wide mb-1">Índice de Errores</p>
              <div className="flex items-end gap-2">
                <p className="text-4xl font-bold text-orange-600 tabular-nums leading-none">{tasaErrores}%</p>
                <p className="text-xs text-orange-700 mb-1">de las recibidas requirió corrección{dashboard?.con_subsanacion ? ` (${cantidad(dashboard.con_subsanacion, "postulación", "postulaciones")})` : ""}</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── ROW 3: ABANDONMENT FUNNEL ── */}
        {formInsights?.completion_funnel && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-1">Análisis de Deserción (Embudo de Formularios)</h3>
            <p className="text-xs text-gray-500 mb-6">Mide la cantidad de usuarios que inician un trámite pero lo abandonan antes de enviarlo (quedan estancados en estado borrador).</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Form 2A */}
              {(() => {
                const total2A = formInsights.completion_funnel.form2a_borradores + formInsights.completion_funnel.form2a_enviadas;
                const desercionPct2A = total2A > 0 ? Math.round((formInsights.completion_funnel.form2a_borradores / total2A) * 100) : 0;
                return (
                  <div className="bg-gray-50 rounded-xl p-5 border border-gray-200 transition-all hover:shadow-md">
                    <div className="flex justify-between items-end mb-3">
                      <span className="text-sm font-semibold text-gray-800">Formulario 2A</span>
                      <div className="text-right">
                        <span className="text-3xl font-bold text-blue-600 tabular-nums leading-none">{desercionPct2A}%</span>
                        <span className="text-[10px] font-bold text-gray-500 ml-1 uppercase tracking-wider">Deserción</span>
                      </div>
                    </div>
                    
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-4 overflow-hidden flex">
                      <div className="bg-blue-500 h-2 transition-all duration-1000" style={{ width: `${100 - desercionPct2A}%` }} title="Enviados exitosamente"></div>
                      <div className="bg-gray-300 h-2 transition-all duration-1000" style={{ width: `${desercionPct2A}%` }} title="Abandonados"></div>
                    </div>
                    
                    <div className="bg-white rounded-lg border border-gray-200 p-3 text-sm text-center shadow-sm">
                      <span className="text-gray-600">De <strong className="text-gray-900 text-base">{total2A}</strong> usuarios que iniciaron el trámite, <strong className="text-blue-600 text-base">{formInsights.completion_funnel.form2a_borradores}</strong> lo abandonaron.</span>
                    </div>
                  </div>
                );
              })()}

              {/* Form 2B */}
              {(() => {
                const total2B = formInsights.completion_funnel.form2b_borradores + formInsights.completion_funnel.form2b_enviadas;
                const desercionPct2B = total2B > 0 ? Math.round((formInsights.completion_funnel.form2b_borradores / total2B) * 100) : 0;
                return (
                  <div className="bg-gray-50 rounded-xl p-5 border border-gray-200 transition-all hover:shadow-md">
                    <div className="flex justify-between items-end mb-3">
                      <span className="text-sm font-semibold text-gray-800">Formulario 2B</span>
                      <div className="text-right">
                        <span className="text-3xl font-bold text-indigo-600 tabular-nums leading-none">{desercionPct2B}%</span>
                        <span className="text-[10px] font-bold text-gray-500 ml-1 uppercase tracking-wider">Deserción</span>
                      </div>
                    </div>
                    
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-4 overflow-hidden flex">
                      <div className="bg-indigo-500 h-2 transition-all duration-1000" style={{ width: `${100 - desercionPct2B}%` }} title="Enviados exitosamente"></div>
                      <div className="bg-gray-300 h-2 transition-all duration-1000" style={{ width: `${desercionPct2B}%` }} title="Abandonados"></div>
                    </div>
                    
                    <div className="bg-white rounded-lg border border-gray-200 p-3 text-sm text-center shadow-sm">
                      <span className="text-gray-600">De <strong className="text-gray-900 text-base">{total2B}</strong> usuarios que iniciaron el trámite, <strong className="text-indigo-600 text-base">{formInsights.completion_funnel.form2b_borradores}</strong> lo abandonaron.</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* ── ROW 4: CHARTS ── */}
        <div className="grid grid-cols-1 gap-5">
          {/* Timeline */}
          <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-1">Postulaciones en el Tiempo</h3>
            <p className="text-xs text-gray-500 mb-6">Evolución histórica de trámites ingresados por mes.</p>
            {timelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="month_label" tick={{ fontSize: 12, fill: "#6B7280" }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{ stroke: '#9CA3AF', strokeWidth: 1, strokeDasharray: '3 3' }} 
                    contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)", fontSize: "13px" }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="count" 
                    stroke="#0EA5E9" 
                    strokeWidth={3} 
                    fillOpacity={1} 
                    fill="url(#colorCount)" 
                    name="Postulaciones" 
                    activeDot={{ r: 6, fill: '#0EA5E9', stroke: '#fff', strokeWidth: 2 }}
                    dot={(props) => {
                      const { cx, cy, payload } = props;
                      const maxVal = Math.max(...timelineData.map(d => d.count));
                      if (payload.count === maxVal && maxVal > 0) {
                        return (
                          <g key={`max-dot-${payload.month_label}`}>
                            <circle cx={cx} cy={cy} r={6} fill="#EF4444" stroke="#fff" strokeWidth={2} className="animate-pulse" />
                            <text x={cx} y={cy - 12} textAnchor="middle" fill="#EF4444" fontSize="10" fontWeight="bold">TOP</text>
                          </g>
                        );
                      }
                      return null;
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-gray-400 text-sm bg-gray-50 rounded-lg">Sin datos históricos</div>
            )}
          </div>
        </div>

        {/* ── ROW 5: PER-CONCURSO BARS ── */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-1">Volumen de Postulaciones por Concurso</h3>
          <p className="text-xs text-gray-500 mb-6">Distribución absoluta de trámites ordenados de mayor a menor volumen total.</p>
          {porConcurso.length > 0 ? (
            <ResponsiveContainer width="100%" height={340}>
              <BarChart 
                data={[...porConcurso].map((c) => {
                  const total = (c.enviadas || 0) + (c.en_revision || 0) + (c.admisibles || 0) + (c.no_admisibles || 0) + (c.requiere_subsanacion || 0) + (c.anuladas || 0) + (c.borrador || 0);
                  const shortName = c.nombre.length > 25 ? c.nombre.slice(0, 25) + "…" : c.nombre;
                  return { ...c, total, shortName };
                }).sort((a, b) => b.total - a.total)} 
                margin={{ top: 20, right: 10, left: -20, bottom: 90 }}
                barSize={40}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: "#6B7280" }} angle={-35} textAnchor="end" height={90} interval={0} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                <Tooltip 
                  cursor={{ fill: '#F9FAFB' }} 
                  contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)", fontSize: "13px" }}
                  formatter={(value, name) => [value, name]}
                  labelFormatter={(label, payload) => {
                    const data = payload && payload.length ? payload[0].payload : null;
                    return <span className="font-bold text-gray-800">{data ? `${data.nombre} (Total: ${data.total})` : label}</span>;
                  }}
                />
                <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ paddingBottom: "20px", fontSize: "12px", color: "#374151" }} />
                <Bar dataKey="enviadas" stackId="a" fill={STATUS_COLORS[ESTADOS.ENVIADA]} name={etiquetaEstado(ESTADOS.ENVIADA)} />
                <Bar dataKey="en_revision" stackId="a" fill={STATUS_COLORS[ESTADOS.EN_REVISION]} name={etiquetaEstado(ESTADOS.EN_REVISION)} />
                <Bar dataKey="admisibles" stackId="a" fill={STATUS_COLORS[ESTADOS.ADMISIBLE]} name={etiquetaEstado(ESTADOS.ADMISIBLE)} />
                <Bar dataKey="no_admisibles" stackId="a" fill={STATUS_COLORS[ESTADOS.NO_ADMISIBLE]} name={etiquetaEstado(ESTADOS.NO_ADMISIBLE)} />
                <Bar dataKey="requiere_subsanacion" stackId="a" fill={STATUS_COLORS[ESTADOS.REQUIERE_SUBSANACION]} name={etiquetaEstado(ESTADOS.REQUIERE_SUBSANACION)} />
                <Bar dataKey="anuladas" stackId="a" fill={STATUS_COLORS[ESTADOS.ANULADA]} name={etiquetaEstado(ESTADOS.ANULADA)} />
                <Bar dataKey="borrador" stackId="a" fill={STATUS_COLORS[ESTADOS.BORRADOR]} name={etiquetaEstado(ESTADOS.BORRADOR)} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[340px] flex items-center justify-center text-gray-400 text-sm bg-gray-50 rounded-lg">Sin datos de volumen</div>
          )}
        </div>

        {/* ── ROW 6: FORM INSIGHTS ── */}
        {formInsights && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Institutions */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Instituciones con Más Postulaciones</h3>
              {formInsights.top_institutions?.length > 0 ? (
                <div className="space-y-4">
                  {formInsights.top_institutions.map((inst, i) => {
                    const maxCount = formInsights.top_institutions[0]?.count || 1;
                    const pct = (inst.count / maxCount) * 100;
                    return (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700 truncate mr-2 font-medium">{inst.name}</span>
                          <span className="text-gray-500 font-bold tabular-nums">{inst.count}</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded h-1.5">
                          <div className="bg-sky-500 h-1.5 rounded transition-all duration-500" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-400 text-sm text-center py-8">Sin datos</p>
              )}
            </div>

            {/* Concursos más difíciles */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Concursos con Mayor Tasa de No Admisibilidad</h3>
              {(() => {
                const concursosDificiles = porConcurso
                  .map(c => {
                    const evaluadas = c.admisibles + c.no_admisibles;
                    const tasa = evaluadas > 0 ? (c.no_admisibles / evaluadas) * 100 : 0;
                    return { ...c, tasa, evaluadas };
                  })
                  .filter(c => c.evaluadas > 0)
                  .sort((a, b) => b.tasa - a.tasa)
                  .slice(0, 5);
                
                if (concursosDificiles.length === 0) return <p className="text-gray-400 text-sm text-center py-8">No hay concursos con evaluaciones finalizadas</p>;

                return (
                  <div className="space-y-3">
                    {concursosDificiles.map((c, i) => (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700 truncate mr-2 font-medium">{c.nombre}</span>
                          <span className="text-rose-600 font-bold tabular-nums">{Math.round(c.tasa)}%</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded h-1.5">
                          <div className="bg-rose-500 h-1.5 rounded transition-all duration-500" style={{ width: `${c.tasa}%` }}></div>
                        </div>
                        <p className="text-[10.5px] text-gray-400 mt-1 text-right leading-none">{c.no_admisibles} no admisibles de {c.evaluadas} evaluadas</p>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
        </>)}
      </div>

      {/* ── MODAL: DETALLE DE ESTADOS ── */}
      {modalState.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-5 border-b border-gray-200 bg-gray-50">
              <h2 className="text-lg font-bold text-gray-800 tracking-tight">{modalState.title}</h2>
              <button onClick={() => setModalState({ open: false, title: '', estado: '' })} className="text-gray-400 hover:text-gray-700 bg-white hover:bg-gray-200 rounded-full p-1.5 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-0 flex-1 overflow-auto bg-gray-50/30">
              {modalLoading ? (
                <div className="flex flex-col justify-center items-center py-20">
                  <div className="animate-spin rounded-full h-10 w-10 border-2 border-gray-300 border-t-sky-600 mb-4"></div>
                  <p className="text-sm text-gray-500 font-medium">Cargando postulaciones...</p>
                </div>
              ) : modalError ? (
                <p role="alert" className="text-center text-sm text-red-700 py-20">{modalError}</p>
              ) : modalData.length > 0 ? (
                <div className="overflow-x-auto">
                  {modalTotal > modalData.length && (
                    <p className="px-5 pt-4 text-xs text-gray-500">
                      Se muestran las {modalData.length} más recientes de {modalTotal}.
                    </p>
                  )}
                  <table className="w-full text-left text-sm text-gray-600">
                    <thead className="text-xs text-gray-500 uppercase bg-gray-100/80 sticky top-0 shadow-sm">
                      <tr>
                        <th className="px-5 py-4 font-semibold">Folio</th>
                        <th className="px-5 py-4 font-semibold">Enviada</th>
                        <th className="px-5 py-4 font-semibold">Concurso</th>
                        <th className="px-5 py-4 font-semibold">Organización / Usuario</th>
                        <th className="px-5 py-4 font-semibold text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {modalData.map(item => (
                        <tr key={item.id} className="hover:bg-sky-50/30 transition-colors group">
                          <td className="px-5 py-4 font-mono font-medium text-gray-900">{item.codigo_folio || "Sin folio"}</td>
                          <td className="px-5 py-4 text-gray-500 whitespace-nowrap">
                            {item.fecha_envio
                              ? formatFechaHora(item.fecha_envio)
                              : <span title={`Creada el ${formatFecha(item.fecha_creacion)}`}>Sin enviar</span>}
                          </td>
                          <td className="px-5 py-4">
                            <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-700">
                              {item.concurso_nombre || 'Desconocido'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-gray-800 font-medium">{item.nombre_institucion || 'Sin nombre aún'}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {[item.rut_institucion, item.usuario_nombre].filter(Boolean).join(" · ")}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-right">
                            {/* Never sent (a draft, or annulled as a draft): there is nothing to review */}
                            {item.fecha_envio ? (
                              <button onClick={() => navigate(`/admin/revisar-postulacion/${item.id}`)} className="btn-enlace inline-flex items-center">
                                Ver Ficha <span className="ml-1">→</span>
                              </button>
                            ) : (
                              <span className="text-xs text-gray-400">No enviada</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                  <svg className="w-12 h-12 mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
                  <p className="text-base font-medium text-gray-500">No se encontraron postulaciones</p>
                  <p className="text-sm mt-1">No hay trámites en este estado para los filtros actuales.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ── HELPER COMPONENTS ── */
const KPICard = ({ label, value, sub, accent = "border-gray-200" }) => (
  <div className={`bg-white border rounded-lg p-5 border-l-4 ${accent}`}>
    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
    <p className="text-3xl font-bold text-gray-900 tabular-nums">{value}</p>
    {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
  </div>
);

const MetricCard = ({ label, value, sub }) => (
  <div className="bg-white border border-gray-200 rounded-lg p-5">
    <p className="text-sm font-medium text-gray-500 mb-1">{label}</p>
    <p className="text-2xl font-bold text-gray-900 tabular-nums">{value}</p>
    {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
  </div>
);

const FunnelCard = ({ label, value, filled }) => (
  <div className={`border rounded p-3 text-center ${filled ? "bg-sky-50 border-sky-200" : "bg-white border-gray-200"}`}>
    <p className={`text-2xl font-bold ${filled ? "text-sky-700" : "text-gray-700"}`}>{value}</p>
    <p className="text-xs text-gray-500 mt-1">{label}</p>
  </div>
);

const StatusMetric = ({ label, count, pct, dotColor }) => (
  <div className="bg-gray-50 border border-gray-200 rounded p-3">
    <div className="flex items-center space-x-2 mb-2">
      <div className={`w-2 h-2 rounded-full ${dotColor}`}></div>
      <p className="text-xs font-medium text-gray-600 truncate">{label}</p>
    </div>
    <div className="flex items-end justify-between">
      <p className="text-lg font-bold text-gray-900 leading-none">{count}</p>
      <p className="text-xs font-semibold text-gray-500 bg-white px-1.5 py-0.5 rounded border border-gray-200">{pct}%</p>
    </div>
  </div>
);

export default AnalyticsDashboard;