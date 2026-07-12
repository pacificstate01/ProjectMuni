import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { analyticsAPI, adminAPI } from "../../services/api";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  Area, AreaChart,
} from "recharts";

// Enterprise-grade muted palette
const STATUS_COLORS = {
  borrador: "#6B7280",
  enviada: "#2563EB",
  revisando: "#D97706",
  aprobada: "#059669",
  rechazada: "#DC2626",
  subsanacion: "#7C3AED",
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
  const [exportConcurso, setExportConcurso] = useState("");
  const [exportYears, setExportYears] = useState([]); // Array for multi-select
  const [exportEstados, setExportEstados] = useState([]); // Array for multi-select
  const [exportFechaDesde, setExportFechaDesde] = useState("");
  const [exportFechaHasta, setExportFechaHasta] = useState("");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { loadAllData(); }, []);

  const loadAllData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashData, concursoData, statusData, timeData, insightsData, concursosData] =
        await Promise.all([
          analyticsAPI.getDashboard(),
          analyticsAPI.getPostulacionesPorConcurso(),
          analyticsAPI.getStatusDistribution(),
          analyticsAPI.getTimeline(),
          analyticsAPI.getFormInsights(),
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

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const params = {};
      if (exportConcurso) params.concurso = exportConcurso;
      if (exportYears.length > 0) params.years = exportYears.join(",");
      if (exportEstados.length > 0) params.estados = exportEstados.join(",");
      if (exportFechaDesde) params.fecha_desde = exportFechaDesde;
      if (exportFechaHasta) params.fecha_hasta = exportFechaHasta;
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
      if (exportConcurso) params.concurso = exportConcurso;
      if (exportYears.length > 0) params.years = exportYears.join(",");
      if (exportEstados.length > 0) params.estados = exportEstados.join(",");
      if (exportFechaDesde) params.fecha_desde = exportFechaDesde;
      if (exportFechaHasta) params.fecha_hasta = exportFechaHasta;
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

  const handleLogout = () => {
    localStorage.removeItem("admin_access_token");
    localStorage.removeItem("admin_refresh_token");
    localStorage.removeItem("admin_user");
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

  const ESTADOS_OPCIONES = [
    { value: 'borrador', label: 'Borrador' },
    { value: 'enviada', label: 'Enviada' },
    { value: 'revisando', label: 'En Revisión' },
    { value: 'aprobada', label: 'Aprobada' },
    { value: 'rechazada', label: 'Rechazada' },
    { value: 'subsanacion', label: 'Subsanación' },
  ];

  const bankNames = { BE: "Banco Estado", BC: "Banco de Chile", SA: "Santander", BCI: "BCI" };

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
          <button onClick={loadAllData} className="px-5 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded text-sm font-medium transition-colors">
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const tasaAprobacion = dashboard?.tasa_aprobacion || 0;
  const tasaRechazo = dashboard?.tasa_rechazo || 0;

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
            <div className="flex items-center space-x-2">
              <button onClick={() => navigate("/admin/dashboard")} className="px-4 py-1.5 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 hover:border-gray-400 rounded transition-colors">
                ← Volver al Panel
              </button>
              <button onClick={handleLogout} className="px-4 py-1.5 text-sm text-gray-400 hover:text-red-600 transition-colors">
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-5">

        {/* ── ROW 1: PRIORITY KPIs ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Pendientes — muted warning yellow */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 border-l-4 border-l-amber-500">
            <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-2">Pendientes de Revisión</p>
            <p className="text-3xl font-bold text-gray-900 tabular-nums">{dashboard?.enviadas_pendientes || 0}</p>
            <p className="text-xs text-amber-600 mt-1">postulaciones esperando evaluación</p>
          </div>
          {/* Subsanación — muted light purple */}
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-5 border-l-4 border-l-purple-400">
            <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide mb-2">En Subsanación</p>
            <p className="text-3xl font-bold text-gray-900 tabular-nums">{dashboard?.en_subsanacion || 0}</p>
            <p className="text-xs text-purple-600 mt-1">plazo de 15 días para corregir</p>
          </div>
          <KPICard
            label="Tiempo Promedio de Revisión"
            value={dashboard?.promedio_revision_dias != null ? `${dashboard.promedio_revision_dias} días` : "—"}
            accent="border-slate-500"
            sub="desde envío hasta dictamen"
          />
        </div>

        {/* ── ROW 2: ALL STATUS BREAKDOWN WITH PERCENTAGES ── */}
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Desglose por Estado</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatusMetric label="Enviadas" count={dashboard?.enviadas_pendientes || 0} pct={dashboard?.tasa_enviadas || 0} dotColor="bg-blue-600" />
            <StatusMetric label="En Revisión" count={dashboard?.revisando || 0} pct={dashboard?.tasa_revisando || 0} dotColor="bg-amber-600" />
            <StatusMetric label="Subsanación" count={dashboard?.en_subsanacion || 0} pct={dashboard?.tasa_subsanacion || 0} dotColor="bg-violet-600" />
            <StatusMetric label="Aprobadas" count={dashboard?.aprobadas || 0} pct={dashboard?.tasa_aprobacion || 0} dotColor="bg-emerald-600" />
            <StatusMetric label="Rechazadas" count={dashboard?.rechazadas || 0} pct={dashboard?.tasa_rechazo || 0} dotColor="bg-red-600" />
            <StatusMetric label="Borrador" count={dashboard?.borrador || 0} pct={dashboard?.tasa_borrador || 0} dotColor="bg-gray-500" />
          </div>
        </div>

        {/* ── ROW 3: TOTALS ── */}
        <div className="grid grid-cols-2 gap-4">
          <MetricCard label="Total Postulaciones" value={dashboard?.total_postulaciones || 0} />
          <MetricCard label="Concursos" value={`${dashboard?.concursos_activos || 0} / ${dashboard?.concursos_total || 0}`} sub="activos / totales" />
        </div>

        {/* ── ROW 3: USERS ── */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center space-x-4">
            <div className="h-10 w-10 bg-slate-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" /></svg>
            </div>
            <div>
              <p className="text-xl font-semibold text-gray-900">{dashboard?.usuarios_activos_30d || 0}</p>
              <p className="text-xs text-gray-500">Usuarios activos <span className="text-gray-400">(últimos 30 días)</span></p>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center space-x-4">
            <div className="h-10 w-10 bg-slate-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" /></svg>
            </div>
            <div>
              <p className="text-xl font-semibold text-gray-900">{dashboard?.total_usuarios || 0}</p>
              <p className="text-xs text-gray-500">Usuarios registrados</p>
            </div>
          </div>
        </div>

        {/* ── ROW 4: CHARTS ── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Status Distribution */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Distribución de Estados</h3>
            {statusDist.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={statusDist} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={2} dataKey="count" nameKey="label"
                    label={({ label, percent }) => `${label} ${(percent * 100).toFixed(0)}%`}
                    labelLine={{ stroke: "#9CA3AF", strokeWidth: 1 }}
                  >
                    {statusDist.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.estado] || "#6B7280"} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} contentStyle={{ borderRadius: "4px", border: "1px solid #e5e7eb", fontSize: "13px" }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-gray-400 text-sm">Sin datos</div>
            )}
          </div>

          {/* Timeline */}
          <div className="lg:col-span-3 bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Postulaciones en el Tiempo</h3>
            {timelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={timelineData}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="month_label" tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <Tooltip contentStyle={{ borderRadius: "4px", border: "1px solid #e5e7eb", fontSize: "13px" }} />
                  <Area type="monotone" dataKey="count" stroke="#0EA5E9" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" name="Postulaciones" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-gray-400 text-sm">Sin datos</div>
            )}
          </div>
        </div>

        {/* ── ROW 5: PER-CONCURSO BARS ── */}
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Postulaciones por Concurso</h3>
          {porConcurso.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={porConcurso.map((c) => ({ ...c, nombre: c.nombre.length > 25 ? c.nombre.slice(0, 25) + "…" : c.nombre }))} margin={{ top: 5, right: 20, left: 10, bottom: 90 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="nombre" tick={{ fontSize: 10, fill: "#6B7280" }} angle={-35} textAnchor="end" height={90} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} />
                <Tooltip contentStyle={{ borderRadius: "4px", border: "1px solid #e5e7eb", fontSize: "13px" }} />
                <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: "20px", fontSize: "12px", fontWeight: "500", color: "#374151" }} />
                <Bar dataKey="enviadas" stackId="a" fill={STATUS_COLORS.enviada} name="Enviadas" />
                <Bar dataKey="aprobadas" stackId="a" fill={STATUS_COLORS.aprobada} name="Aprobadas" />
                <Bar dataKey="rechazadas" stackId="a" fill={STATUS_COLORS.rechazada} name="Rechazadas" />
                <Bar dataKey="subsanacion" stackId="a" fill={STATUS_COLORS.subsanacion} name="Subsanación" />
                <Bar dataKey="borrador" stackId="a" fill={STATUS_COLORS.borrador} name="Borrador" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[320px] flex items-center justify-center text-gray-400 text-sm">Sin datos</div>
          )}
        </div>

        {/* ── ROW 6: FORM INSIGHTS ── */}
        {formInsights && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Top Institutions */}
            <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Instituciones con Más Postulaciones</h3>
              {formInsights.top_institutions?.length > 0 ? (
                <div className="space-y-3">
                  {formInsights.top_institutions.map((inst, i) => {
                    const maxCount = formInsights.top_institutions[0]?.count || 1;
                    const pct = (inst.count / maxCount) * 100;
                    return (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700 truncate mr-2">{inst.name}</span>
                          <span className="text-gray-500 font-medium tabular-nums">{inst.count}</span>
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

            {/* Right column */}
            <div className="space-y-5">
              {/* Subsanación by form */}
              <div className="bg-white border border-gray-200 rounded-lg p-5">
                <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Subsanaciones por Formulario</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 border border-gray-200 rounded p-3 text-center">
                    <p className="text-2xl font-bold text-gray-800">{formInsights.subsanacion_by_form?.form2a || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">Formulario 2A</p>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded p-3 text-center">
                    <p className="text-2xl font-bold text-gray-800">{formInsights.subsanacion_by_form?.form2b || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">Formulario 2B</p>
                  </div>
                </div>
              </div>

              {/* Bank Distribution */}
              <div className="bg-white border border-gray-200 rounded-lg p-5">
                <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Distribución por Banco</h3>
                {formInsights.bank_distribution?.length > 0 ? (
                  <div className="space-y-2">
                    {formInsights.bank_distribution.map((bank, i) => (
                      <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                        <span className="text-sm text-gray-700">{bankNames[bank.name] || bank.name}</span>
                        <span className="text-sm font-semibold text-gray-800 tabular-nums">{bank.count}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm">Sin datos</p>
                )}
              </div>

              {/* Account Type */}
              {formInsights.account_type_distribution?.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-lg p-5">
                  <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Tipo de Cuenta</h3>
                  <div className="space-y-2">
                    {formInsights.account_type_distribution.map((acct, i) => (
                      <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                        <span className="text-sm text-gray-700">{acct.name}</span>
                        <span className="text-sm font-semibold text-gray-800 tabular-nums">{acct.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── ROW 7: COMPLETION FUNNEL ── */}
        {formInsights?.completion_funnel && (
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Embudo de Completación</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <FunnelCard label="Form 2A — Borradores" value={formInsights.completion_funnel.form2a_borradores} />
              <FunnelCard label="Form 2A — Enviados" value={formInsights.completion_funnel.form2a_enviadas} filled />
              <FunnelCard label="Form 2B — Borradores" value={formInsights.completion_funnel.form2b_borradores} />
              <FunnelCard label="Form 2B — Enviados" value={formInsights.completion_funnel.form2b_enviadas} filled />
            </div>
          </div>
        )}

        {/* ── ROW 8: EXPORT ── */}
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Exportar Datos</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-4 items-start">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Años</label>
              <div className="border border-gray-300 rounded max-h-32 overflow-y-auto bg-white p-2 text-sm">
                 {availableYears.map(year => (
                    <label key={year} className="flex items-center space-x-2 py-1 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={exportYears.includes(year)}
                        onChange={() => handleMultiSelectToggle(year, exportYears, setExportYears)}
                        className="rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span>{year}</span>
                    </label>
                 ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Estados</label>
              <div className="border border-gray-300 rounded max-h-32 overflow-y-auto bg-white p-2 text-sm">
                 {ESTADOS_OPCIONES.map(estado => (
                    <label key={estado.value} className="flex items-center space-x-2 py-1 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={exportEstados.includes(estado.value)}
                        onChange={() => handleMultiSelectToggle(estado.value, exportEstados, setExportEstados)}
                        className="rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span>{estado.label}</span>
                    </label>
                 ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Concurso Específico</label>
              <select value={exportConcurso} onChange={(e) => setExportConcurso(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:ring-1 focus:ring-gray-400">
                <option value="">Todos</option>
                {concursos.map((c) => (<option key={c.id} value={c.id}>{c.nombre}</option>))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Desde</label>
              <input type="date" value={exportFechaDesde} onChange={(e) => setExportFechaDesde(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:ring-1 focus:ring-gray-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Hasta</label>
              <input type="date" value={exportFechaHasta} onChange={(e) => setExportFechaHasta(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:ring-1 focus:ring-gray-400" />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={handleExportCSV} disabled={exporting}
              className="px-5 py-2.5 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 shadow-sm text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              <span>{exporting ? "Exportando..." : "Descargar CSV"}</span>
            </button>
            <button onClick={handleExportExcel} disabled={exporting}
              className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 shadow-sm text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              <span>{exporting ? "Exportando..." : "Descargar Excel"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-200 mt-8 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-5">
          <p className="text-center text-xs text-gray-400">Secretaría Comunal de Planificación — Municipalidad de Arica</p>
        </div>
      </footer>
    </div>
  );
};

/* ── HELPER COMPONENTS ── */

const KPICard = ({ label, value, accent, sub }) => (
  <div className={`bg-white border border-gray-200 rounded-lg p-5 border-l-4 ${accent}`}>
    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
    <p className="text-3xl font-bold text-gray-900 tabular-nums">{value}</p>
    <p className="text-xs text-gray-400 mt-1">{sub}</p>
  </div>
);

const MetricCard = ({ label, value, bar, barColor, sub }) => (
  <div className="bg-white border border-gray-200 rounded-lg p-4">
    <p className="text-xs text-gray-500 font-medium mb-2">{label}</p>
    <p className="text-2xl font-bold text-gray-900 tabular-nums">{value}</p>
    {bar !== undefined && (
      <div className="mt-2 flex items-center space-x-2">
        <div className="flex-1 bg-gray-100 rounded-full h-1.5">
          <div className={`${barColor} h-1.5 rounded-full transition-all duration-700`} style={{ width: `${bar}%` }}></div>
        </div>
        <span className="text-xs font-medium text-gray-500 tabular-nums">{bar}%</span>
      </div>
    )}
    {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
  </div>
);

const FunnelCard = ({ label, value, filled }) => (
  <div className={`rounded-lg p-4 text-center border ${filled ? "bg-slate-50 border-slate-200" : "bg-gray-50 border-gray-200"}`}>
    <p className={`text-2xl font-bold ${filled ? "text-slate-700" : "text-gray-600"}`}>{value || 0}</p>
    <p className="text-xs text-gray-500 mt-1">{label}</p>
  </div>
);

const StatusMetric = ({ label, count, pct, dotColor }) => (
  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
    <div className="flex items-center justify-center space-x-2 mb-2">
      <div className={`w-2.5 h-2.5 rounded-full ${dotColor}`}></div>
      <span className="text-xs font-medium text-gray-600 uppercase tracking-wide">{label}</span>
    </div>
    <p className="text-2xl font-bold text-gray-900 tabular-nums">{count}</p>
    <div className="mt-2 flex items-center space-x-2">
      <div className="flex-1 bg-gray-200 rounded-full h-1.5">
        <div className={`${dotColor} h-1.5 rounded-full transition-all duration-700`} style={{ width: `${Math.min(pct, 100)}%` }}></div>
      </div>
      <span className="text-xs font-medium text-gray-500 tabular-nums w-10 text-right">{pct}%</span>
    </div>
  </div>
);

export default AnalyticsDashboard;
