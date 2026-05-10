import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { analyticsAPI, adminAPI } from "../../services/api";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  LineChart, Line, Area, AreaChart,
} from "recharts";

const COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899"];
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

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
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

  // Bank code to name map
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <img
                src="/images/1-logo-muniarica-vertical-azul.png"
                alt="Logo"
                className="h-16 w-auto"
              />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Dashboard Analítico
                </h1>
                <p className="text-sm text-gray-500">
                  Secretaría Comunal de Planificación — Municipalidad de Arica
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate("/admin/dashboard")}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm font-medium"
              >
                ← Volver al Panel
              </button>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-sm font-medium"
              >
                Salir
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* ============ KPI CARDS ============ */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <KPICard
            title="Total Postulaciones"
            value={dashboard?.total_postulaciones || 0}
            color="blue"
            icon="📋"
          />
          <KPICard
            title="Aprobadas"
            value={dashboard?.aprobadas || 0}
            subtitle={`${dashboard?.tasa_aprobacion || 0}%`}
            color="green"
            icon="✅"
          />
          <KPICard
            title="Rechazadas"
            value={dashboard?.rechazadas || 0}
            subtitle={`${dashboard?.tasa_rechazo || 0}%`}
            color="red"
            icon="❌"
          />
          <KPICard
            title="Pendientes"
            value={dashboard?.enviadas_pendientes || 0}
            color="yellow"
            icon="⏳"
          />
          <KPICard
            title="En Subsanación"
            value={dashboard?.en_subsanacion || 0}
            color="purple"
            icon="🔄"
          />
          <KPICard
            title="Tiempo Promedio"
            value={
              dashboard?.promedio_revision_dias != null
                ? `${dashboard.promedio_revision_dias}d`
                : "—"
            }
            subtitle="de revisión"
            color="indigo"
            icon="⏱️"
          />
        </div>

        {/* ============ SECOND ROW: Mini KPIs ============ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center space-x-3">
            <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center text-lg">🏢</div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{dashboard?.concursos_activos || 0}</p>
              <p className="text-xs text-gray-500">Concursos Activos</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center space-x-3">
            <div className="h-10 w-10 bg-gray-100 rounded-lg flex items-center justify-center text-lg">📁</div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{dashboard?.concursos_total || 0}</p>
              <p className="text-xs text-gray-500">Concursos Totales</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center space-x-3">
            <div className="h-10 w-10 bg-green-100 rounded-lg flex items-center justify-center text-lg">👥</div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{dashboard?.usuarios_activos_30d || 0}</p>
              <p className="text-xs text-gray-500">Usuarios Activos (30d)</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center space-x-3">
            <div className="h-10 w-10 bg-purple-100 rounded-lg flex items-center justify-center text-lg">🌐</div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{dashboard?.total_usuarios || 0}</p>
              <p className="text-xs text-gray-500">Usuarios Registrados</p>
            </div>
          </div>
        </div>

        {/* ============ CHARTS ROW 1 ============ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Status Distribution Donut */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              Distribución de Estados
            </h3>
            {statusDist.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusDist}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={3}
                    dataKey="count"
                    nameKey="label"
                    label={({ label, percent }) =>
                      `${label} (${(percent * 100).toFixed(0)}%)`
                    }
                  >
                    {statusDist.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={STATUS_COLORS[entry.estado] || COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [value, name]}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-400">
                Sin datos disponibles
              </div>
            )}
          </div>

          {/* Timeline Area Chart */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              Postulaciones en el Tiempo
            </h3>
            {timelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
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
                  <Tooltip
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorCount)"
                    name="Postulaciones"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-400">
                Sin datos disponibles
              </div>
            )}
          </div>
        </div>

        {/* ============ CHARTS ROW 2: Postulaciones por Concurso ============ */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            Postulaciones por Concurso
          </h3>
          {porConcurso.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <BarChart
                data={porConcurso.map((c) => ({
                  ...c,
                  nombre: c.nombre.length > 25 ? c.nombre.slice(0, 25) + "…" : c.nombre,
                }))}
                margin={{ top: 5, right: 30, left: 20, bottom: 60 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="nombre"
                  tick={{ fontSize: 11 }}
                  angle={-30}
                  textAnchor="end"
                  height={80}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }}
                />
                <Legend />
                <Bar dataKey="enviadas" stackId="a" fill={STATUS_COLORS.enviada} name="Enviadas" radius={[0, 0, 0, 0]} />
                <Bar dataKey="aprobadas" stackId="a" fill={STATUS_COLORS.aprobada} name="Aprobadas" />
                <Bar dataKey="rechazadas" stackId="a" fill={STATUS_COLORS.rechazada} name="Rechazadas" />
                <Bar dataKey="subsanacion" stackId="a" fill={STATUS_COLORS.subsanacion} name="Subsanación" />
                <Bar dataKey="borrador" stackId="a" fill={STATUS_COLORS.borrador} name="Borrador" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[350px] flex items-center justify-center text-gray-400">
              Sin datos disponibles
            </div>
          )}
        </div>

        {/* ============ FORM INSIGHTS ============ */}
        {formInsights && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Institutions */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Instituciones con Más Postulaciones
              </h3>
              {formInsights.top_institutions?.length > 0 ? (
                <div className="space-y-3">
                  {formInsights.top_institutions.map((inst, i) => {
                    const maxCount = formInsights.top_institutions[0]?.count || 1;
                    const pct = (inst.count / maxCount) * 100;
                    return (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700 truncate mr-2">{inst.name}</span>
                          <span className="text-gray-500 font-medium">{inst.count}</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2.5">
                          <div
                            className="bg-blue-500 h-2.5 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-400 text-center py-8">Sin datos disponibles</p>
              )}
            </div>

            {/* Bank & Account Distribution + Subsanación */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
              {/* Bank Distribution */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3">
                  Distribución por Banco
                </h3>
                {formInsights.bank_distribution?.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {formInsights.bank_distribution.map((bank, i) => (
                      <div
                        key={i}
                        className="bg-gray-50 rounded-lg p-3 flex items-center justify-between"
                      >
                        <span className="text-sm text-gray-700">
                          {bankNames[bank.name] || bank.name}
                        </span>
                        <span className="text-sm font-bold text-blue-600">{bank.count}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm">Sin datos</p>
                )}
              </div>

              {/* Account Type Distribution */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3">
                  Tipo de Cuenta
                </h3>
                {formInsights.account_type_distribution?.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {formInsights.account_type_distribution.map((acct, i) => (
                      <div
                        key={i}
                        className="bg-indigo-50 rounded-lg p-3 text-center"
                      >
                        <p className="text-lg font-bold text-indigo-600">{acct.count}</p>
                        <p className="text-xs text-gray-600">{acct.name}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm">Sin datos</p>
                )}
              </div>

              {/* Subsanación by form */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3">
                  Subsanaciones por Formulario
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-amber-600">
                      {formInsights.subsanacion_by_form?.form2a || 0}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">Formulario 2A</p>
                  </div>
                  <div className="bg-violet-50 border border-violet-200 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-violet-600">
                      {formInsights.subsanacion_by_form?.form2b || 0}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">Formulario 2B</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============ COMPLETION FUNNEL ============ */}
        {formInsights?.completion_funnel && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              Embudo de Completación
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <FunnelCard
                label="Form 2A — Borradores"
                value={formInsights.completion_funnel.form2a_borradores}
                color="gray"
              />
              <FunnelCard
                label="Form 2A — Enviados"
                value={formInsights.completion_funnel.form2a_enviadas}
                color="blue"
              />
              <FunnelCard
                label="Form 2B — Borradores"
                value={formInsights.completion_funnel.form2b_borradores}
                color="gray"
              />
              <FunnelCard
                label="Form 2B — Enviados"
                value={formInsights.completion_funnel.form2b_enviadas}
                color="blue"
              />
            </div>
          </div>
        )}

        {/* ============ CSV EXPORT ============ */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            Exportar Datos
          </h3>
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Filtrar por concurso (opcional)
              </label>
              <select
                value={exportConcurso}
                onChange={(e) => setExportConcurso(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900"
              >
                <option value="">Todos los concursos</option>
                {concursos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={handleExportCSV}
              disabled={exporting}
              className="px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            >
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

const KPICard = ({ title, value, subtitle, color, icon }) => {
  const colorMap = {
    blue: "from-blue-500 to-blue-600",
    green: "from-emerald-500 to-emerald-600",
    red: "from-red-500 to-red-600",
    yellow: "from-amber-500 to-amber-600",
    purple: "from-violet-500 to-violet-600",
    indigo: "from-indigo-500 to-indigo-600",
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className={`h-1.5 bg-gradient-to-r ${colorMap[color] || colorMap.blue}`}></div>
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-2xl">{icon}</span>
        </div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500 mt-1">{title}</p>
        {subtitle && (
          <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

const FunnelCard = ({ label, value, color }) => {
  const bgMap = { gray: "bg-gray-50", blue: "bg-blue-50" };
  const textMap = { gray: "text-gray-600", blue: "text-blue-600" };

  return (
    <div className={`${bgMap[color] || "bg-gray-50"} rounded-lg p-4 text-center`}>
      <p className={`text-3xl font-bold ${textMap[color] || "text-gray-600"}`}>
        {value || 0}
      </p>
      <p className="text-xs text-gray-600 mt-1">{label}</p>
    </div>
  );
};

export default AnalyticsDashboard;
