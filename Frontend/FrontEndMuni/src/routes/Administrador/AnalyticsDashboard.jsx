import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { analyticsAPI, adminAPI } from "../../services/api";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  Area, AreaChart,
} from "recharts";

const STATUS_COLORS = {
  borrador: "#94A3B8",
  enviada: "#3B82F6",
  revisando: "#F59E0B",
  aprobada: "#10B981",
  rechazada: "#EF4444",
  subsanacion: "#8B5CF6",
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
      setConcursos(Array.isArray(concursosData) ? concursosData : []);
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

  const handleLogout = () => {
    localStorage.removeItem("admin_access_token");
    localStorage.removeItem("admin_refresh_token");
    localStorage.removeItem("admin_user");
    navigate("/admin");
  };

  const bankNames = { BE: "Banco Estado", BC: "Banco de Chile", SA: "Santander", BCI: "BCI" };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">Cargando analíticas...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-red-500 text-5xl mb-4">⚠️</div>
          <p className="text-gray-800 text-lg font-semibold mb-2">Error al cargar datos</p>
          <p className="text-gray-600 mb-6">{error}</p>
          <button onClick={loadAllData} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium">
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const tasaAprobacion = dashboard?.tasa_aprobacion || 0;
  const tasaRechazo = dashboard?.tasa_rechazo || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* ═══════════ HEADER ═══════════ */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <img src="/images/1-logo-muniarica-vertical-azul.png" alt="Logo" className="h-16 w-auto" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Dashboard Analítico</h1>
                <p className="text-sm text-gray-500">Secretaría Comunal de Planificación — Municipalidad de Arica</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button onClick={() => navigate("/admin/dashboard")} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm font-medium">
                ← Volver al Panel
              </button>
              <button onClick={handleLogout} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-sm font-medium">
                Salir
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* ═══════════ SECTION 1: ACTION REQUIRED (Most Important) ═══════════ */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Pending — needs immediate action */}
          <div className="bg-white rounded-2xl border-2 border-amber-200 p-6 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-28 h-28 bg-amber-50 rounded-full -translate-y-10 translate-x-10"></div>
            <div className="relative">
              <div className="flex items-center justify-between mb-1">
                <span className="text-amber-600 text-sm font-semibold uppercase tracking-wide">Requieren Revisión</span>
                <span className="text-3xl">⏳</span>
              </div>
              <p className="text-5xl font-extrabold text-gray-900">{dashboard?.enviadas_pendientes || 0}</p>
              <p className="text-gray-500 text-sm mt-2">postulaciones esperando ser revisadas</p>
            </div>
          </div>

          {/* Subsanación — time-sensitive */}
          <div className="bg-white rounded-2xl border-2 border-violet-200 p-6 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-28 h-28 bg-violet-50 rounded-full -translate-y-10 translate-x-10"></div>
            <div className="relative">
              <div className="flex items-center justify-between mb-1">
                <span className="text-violet-600 text-sm font-semibold uppercase tracking-wide">En Subsanación</span>
                <span className="text-3xl">🔄</span>
              </div>
              <p className="text-5xl font-extrabold text-gray-900">{dashboard?.en_subsanacion || 0}</p>
              <p className="text-gray-500 text-sm mt-2">con plazo de 15 días para corregir</p>
            </div>
          </div>

          {/* Avg review time — efficiency */}
          <div className="bg-white rounded-2xl border-2 border-sky-200 p-6 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-28 h-28 bg-sky-50 rounded-full -translate-y-10 translate-x-10"></div>
            <div className="relative">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sky-600 text-sm font-semibold uppercase tracking-wide">Tiempo Promedio</span>
                <span className="text-3xl">⏱️</span>
              </div>
              <p className="text-5xl font-extrabold text-gray-900">
                {dashboard?.promedio_revision_dias != null ? `${dashboard.promedio_revision_dias}` : "—"}
              </p>
              <p className="text-gray-500 text-sm mt-2">días promedio de revisión</p>
            </div>
          </div>
        </div>

        {/* ═══════════ SECTION 2: RESULTS OVERVIEW ═══════════ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center space-x-3 mb-3">
              <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center text-lg">📋</div>
              <span className="text-sm text-gray-500 font-medium">Total Postulaciones</span>
            </div>
            <p className="text-3xl font-extrabold text-gray-900">{dashboard?.total_postulaciones || 0}</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center space-x-3 mb-3">
              <div className="h-10 w-10 bg-emerald-100 rounded-lg flex items-center justify-center text-lg">✅</div>
              <span className="text-sm text-gray-500 font-medium">Aprobadas</span>
            </div>
            <p className="text-3xl font-extrabold text-gray-900">{dashboard?.aprobadas || 0}</p>
            <div className="mt-2 flex items-center space-x-2">
              <div className="flex-1 bg-gray-100 rounded-full h-2">
                <div className="bg-emerald-500 h-2 rounded-full transition-all duration-700" style={{ width: `${tasaAprobacion}%` }}></div>
              </div>
              <span className="text-xs font-semibold text-emerald-600">{tasaAprobacion}%</span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center space-x-3 mb-3">
              <div className="h-10 w-10 bg-red-100 rounded-lg flex items-center justify-center text-lg">❌</div>
              <span className="text-sm text-gray-500 font-medium">Rechazadas</span>
            </div>
            <p className="text-3xl font-extrabold text-gray-900">{dashboard?.rechazadas || 0}</p>
            <div className="mt-2 flex items-center space-x-2">
              <div className="flex-1 bg-gray-100 rounded-full h-2">
                <div className="bg-red-500 h-2 rounded-full transition-all duration-700" style={{ width: `${tasaRechazo}%` }}></div>
              </div>
              <span className="text-xs font-semibold text-red-600">{tasaRechazo}%</span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center space-x-3 mb-3">
              <div className="h-10 w-10 bg-indigo-100 rounded-lg flex items-center justify-center text-lg">🏢</div>
              <span className="text-sm text-gray-500 font-medium">Concursos</span>
            </div>
            <p className="text-3xl font-extrabold text-gray-900">{dashboard?.concursos_activos || 0} <span className="text-lg font-normal text-gray-400">/ {dashboard?.concursos_total || 0}</span></p>
            <p className="text-xs text-gray-400 mt-1">activos / totales</p>
          </div>
        </div>

        {/* ═══════════ SECTION 3: USERS ROW ═══════════ */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center space-x-4 shadow-sm">
            <div className="h-12 w-12 bg-green-100 rounded-xl flex items-center justify-center text-2xl">👥</div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{dashboard?.usuarios_activos_30d || 0}</p>
              <p className="text-sm text-gray-500">Usuarios Activos <span className="text-gray-400">(últimos 30 días)</span></p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center space-x-4 shadow-sm">
            <div className="h-12 w-12 bg-purple-100 rounded-xl flex items-center justify-center text-2xl">🌐</div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{dashboard?.total_usuarios || 0}</p>
              <p className="text-sm text-gray-500">Usuarios Registrados</p>
            </div>
          </div>
        </div>

        {/* ═══════════ SECTION 4: CHARTS — Status + Timeline ═══════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Status Donut — narrower, status is quick to read */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-base font-semibold text-gray-800 mb-4">Distribución de Estados</h3>
            {statusDist.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={statusDist} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={3} dataKey="count" nameKey="label"
                    label={({ label, percent }) => `${label} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {statusDist.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.estado] || "#94A3B8"} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[280px] flex items-center justify-center text-gray-400">Sin datos disponibles</div>
            )}
          </div>

          {/* Timeline — wider, trend is the key insight */}
          <div className="lg:col-span-3 bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-base font-semibold text-gray-800 mb-4">Postulaciones en el Tiempo</h3>
            {timelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={timelineData}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month_label" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }} />
                  <Area type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" name="Postulaciones" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[280px] flex items-center justify-center text-gray-400">Sin datos disponibles</div>
            )}
          </div>
        </div>

        {/* ═══════════ SECTION 5: PER-CONCURSO BREAKDOWN ═══════════ */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-gray-800 mb-4">Postulaciones por Concurso</h3>
          {porConcurso.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={porConcurso.map((c) => ({ ...c, nombre: c.nombre.length > 25 ? c.nombre.slice(0, 25) + "…" : c.nombre }))} margin={{ top: 5, right: 30, left: 20, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="nombre" tick={{ fontSize: 11 }} angle={-30} textAnchor="end" height={80} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }} />
                <Legend />
                <Bar dataKey="enviadas" stackId="a" fill={STATUS_COLORS.enviada} name="Enviadas" />
                <Bar dataKey="aprobadas" stackId="a" fill={STATUS_COLORS.aprobada} name="Aprobadas" />
                <Bar dataKey="rechazadas" stackId="a" fill={STATUS_COLORS.rechazada} name="Rechazadas" />
                <Bar dataKey="subsanacion" stackId="a" fill={STATUS_COLORS.subsanacion} name="Subsanación" />
                <Bar dataKey="borrador" stackId="a" fill={STATUS_COLORS.borrador} name="Borrador" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[350px] flex items-center justify-center text-gray-400">Sin datos disponibles</div>
          )}
        </div>

        {/* ═══════════ SECTION 6: FORM INSIGHTS (2-col) ═══════════ */}
        {formInsights && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top Institutions — most important insight */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h3 className="text-base font-semibold text-gray-800 mb-4">Instituciones con Más Postulaciones</h3>
              {formInsights.top_institutions?.length > 0 ? (
                <div className="space-y-3">
                  {formInsights.top_institutions.map((inst, i) => {
                    const maxCount = formInsights.top_institutions[0]?.count || 1;
                    const pct = (inst.count / maxCount) * 100;
                    return (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700 truncate mr-2">{inst.name}</span>
                          <span className="text-gray-500 font-semibold">{inst.count}</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2.5">
                          <div className="bg-blue-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-400 text-center py-8">Sin datos disponibles</p>
              )}
            </div>

            {/* Right column: Bank + Account + Subsanación stacked */}
            <div className="space-y-6">
              {/* Subsanación by form — important operational metric */}
              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-gray-800 mb-3">Subsanaciones por Formulario</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-amber-600">{formInsights.subsanacion_by_form?.form2a || 0}</p>
                    <p className="text-xs text-gray-600 mt-1">Formulario 2A</p>
                  </div>
                  <div className="bg-violet-50 border border-violet-200 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-violet-600">{formInsights.subsanacion_by_form?.form2b || 0}</p>
                    <p className="text-xs text-gray-600 mt-1">Formulario 2B</p>
                  </div>
                </div>
              </div>

              {/* Bank Distribution */}
              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-gray-800 mb-3">Distribución por Banco</h3>
                {formInsights.bank_distribution?.length > 0 ? (
                  <div className="space-y-2">
                    {formInsights.bank_distribution.map((bank, i) => (
                      <div key={i} className="bg-gray-50 rounded-lg p-3 flex items-center justify-between">
                        <span className="text-sm text-gray-700">{bankNames[bank.name] || bank.name}</span>
                        <span className="text-sm font-bold text-blue-600">{bank.count}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm">Sin datos</p>
                )}
              </div>

              {/* Account Type Distribution */}
              {formInsights.account_type_distribution?.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                  <h3 className="text-sm font-semibold text-gray-800 mb-3">Tipo de Cuenta</h3>
                  <div className="space-y-2">
                    {formInsights.account_type_distribution.map((acct, i) => (
                      <div key={i} className="bg-indigo-50 rounded-lg p-3 flex items-center justify-between">
                        <span className="text-sm text-gray-700">{acct.name}</span>
                        <span className="text-sm font-bold text-indigo-600">{acct.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══════════ SECTION 7: COMPLETION FUNNEL ═══════════ */}
        {formInsights?.completion_funnel && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-base font-semibold text-gray-800 mb-4">Embudo de Completación</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <FunnelCard label="Form 2A — Borradores" value={formInsights.completion_funnel.form2a_borradores} color="gray" />
              <FunnelCard label="Form 2A — Enviados" value={formInsights.completion_funnel.form2a_enviadas} color="blue" />
              <FunnelCard label="Form 2B — Borradores" value={formInsights.completion_funnel.form2b_borradores} color="gray" />
              <FunnelCard label="Form 2B — Enviados" value={formInsights.completion_funnel.form2b_enviadas} color="blue" />
            </div>
          </div>
        )}

        {/* ═══════════ SECTION 8: EXPORT (Lowest priority — utility) ═══════════ */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-gray-800 mb-4">Exportar Datos</h3>
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Filtrar por concurso (opcional)</label>
              <select value={exportConcurso} onChange={(e) => setExportConcurso(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900">
                <option value="">Todos los concursos</option>
                {concursos.map((c) => (<option key={c.id} value={c.id}>{c.nombre}</option>))}
              </select>
            </div>
            <button onClick={handleExportCSV} disabled={exporting}
              className="px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2">
              <span>{exporting ? "Exportando..." : "📥 Descargar CSV"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-gray-500">
            <p>Secretaría Comunal de Planificación — Municipalidad de Arica</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

/* ============ HELPER COMPONENTS ============ */

const FunnelCard = ({ label, value, color }) => {
  const bgMap = { gray: "bg-gray-50", blue: "bg-blue-50" };
  const textMap = { gray: "text-gray-600", blue: "text-blue-600" };
  return (
    <div className={`${bgMap[color] || "bg-gray-50"} rounded-lg p-4 text-center`}>
      <p className={`text-3xl font-bold ${textMap[color] || "text-gray-600"}`}>{value || 0}</p>
      <p className="text-xs text-gray-600 mt-1">{label}</p>
    </div>
  );
};

export default AnalyticsDashboard;
