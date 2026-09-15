import re
import os

file_path = r'c:\Users\andre\Desktop\Proyectos_Andre\ProjectMuni\Frontend\FrontEndMuni\src\routes\Administrador\AnalyticsDashboard.jsx'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Rename 'export' variables to 'filter' variables
content = content.replace("exportConcurso", "filterConcurso")
content = content.replace("exportYears", "filterYears")
content = content.replace("exportEstados", "filterEstados")
content = content.replace("exportFechaDesde", "filterFechaDesde")
content = content.replace("exportFechaHasta", "filterFechaHasta")

# 2. Hook loadAllData to use the filters
loadAllData_new = """
  const loadAllData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (filterConcurso) params.concurso = filterConcurso;
      if (filterYears.length > 0) params.years = filterYears.join(",");
      if (filterEstados.length > 0) params.estados = filterEstados.join(",");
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
    loadAllData();
  }, [filterConcurso, filterYears, filterEstados, filterFechaDesde, filterFechaHasta]);
"""

# Replace the original loadAllData
content = re.sub(r'const loadAllData = async \(\) => \{.*?\n  \};\n', loadAllData_new.strip() + '\n', content, flags=re.DOTALL)

# Remove the initial empty useEffect so we don't have double fetch
content = content.replace("useEffect(() => { loadAllData(); }, []);", "")

# 3. Restructure JSX Layout
# Extract the export section
filters_ui = """
        {/* ── ROW 0: INTERACTIVE FILTERS ── */}
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Filtros Globales</h3>
            <div className="flex gap-2">
                <button onClick={handleExportCSV} disabled={exporting}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded transition-colors text-xs font-medium disabled:opacity-50 flex items-center space-x-2">
                  <span>{exporting ? "Exportando..." : "Descargar CSV"}</span>
                </button>
                <button onClick={handleExportExcel} disabled={exporting}
                  className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded transition-colors text-xs font-medium disabled:opacity-50 flex items-center space-x-2">
                  <span>{exporting ? "Exportando..." : "Descargar Excel"}</span>
                </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 items-start">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Años</label>
              <div className="border border-gray-300 rounded max-h-32 overflow-y-auto bg-white p-2 text-sm">
                 {availableYears.map(year => (
                    <label key={year} className="flex items-center space-x-2 py-1 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={filterYears.includes(year)}
                        onChange={() => handleMultiSelectToggle(year, filterYears, setFilterYears)}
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
                        checked={filterEstados.includes(estado.value)}
                        onChange={() => handleMultiSelectToggle(estado.value, filterEstados, setFilterEstados)}
                        className="rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span>{estado.label}</span>
                    </label>
                 ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Concurso Específico</label>
              <select value={filterConcurso} onChange={(e) => setFilterConcurso(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:ring-1 focus:ring-gray-400">
                <option value="">Todos</option>
                {concursos.map((c) => (<option key={c.id} value={c.id}>{c.nombre}</option>))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Desde</label>
              <input type="date" value={filterFechaDesde} onChange={(e) => setFilterFechaDesde(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:ring-1 focus:ring-gray-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Hasta</label>
              <input type="date" value={filterFechaHasta} onChange={(e) => setFilterFechaHasta(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:ring-1 focus:ring-gray-400" />
            </div>
          </div>
        </div>
"""

# Insert filters at the top of the content area
content = content.replace('<div className="max-w-7xl mx-auto px-6 py-6 space-y-5">', '<div className="max-w-7xl mx-auto px-6 py-6 space-y-5">\n' + filters_ui)

# Remove ROW 8 entirely (the old export block)
content = re.sub(r'\{\/\* ── ROW 8: EXPORT ── \*\/}.*?(\{\/\* ── HELPER COMPONENTS ── \*\/})', r'\1', content, flags=re.DOTALL)

# Remove ROW 2
content = re.sub(r'\{\/\* ── ROW 2: ALL STATUS BREAKDOWN WITH PERCENTAGES ── \*\/}.*?(\{\/\* ── ROW 3: TOTALS ── \*\/})', r'\1', content, flags=re.DOTALL)

# Replace USERS and TOTALS with a better TOTALS that includes Tasa de Aprobacion
new_totals_and_funnel = """
        {/* ── ROW 2: HIGH-LEVEL CONVERSION & FUNNEL ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard label="Total Postulaciones Evaluadas" value={(dashboard?.aprobadas || 0) + (dashboard?.rechazadas || 0)} sub="resoluciones emitidas" />
          
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-5">
            <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wide mb-2">Tasa de Aprobación</p>
            <p className="text-3xl font-bold text-emerald-600 tabular-nums">{tasaAprobacion}%</p>
            <p className="text-xs text-emerald-700 mt-1">del total evaluado</p>
          </div>

          <div className="bg-red-50 border border-red-200 rounded-lg p-5">
            <p className="text-xs font-semibold text-red-800 uppercase tracking-wide mb-2">Tasa de Rechazo</p>
            <p className="text-3xl font-bold text-red-600 tabular-nums">{tasaRechazo}%</p>
            <p className="text-xs text-red-700 mt-1">del total evaluado</p>
          </div>
          
          <MetricCard label="Concursos" value={`${dashboard?.concursos_activos || 0} / ${dashboard?.concursos_total || 0}`} sub="activos / totales" />
        </div>

        {/* ── ROW 3: COMPLETION FUNNEL ── */}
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
"""

content = re.sub(r'\{\/\* ── ROW 3: TOTALS ── \*\/}.*?(\{\/\* ── ROW 4: CHARTS ── \*\/})', new_totals_and_funnel + '\n' + r'\1', content, flags=re.DOTALL)

# Remove the old Funnel block at ROW 7
content = re.sub(r'\{\/\* ── ROW 7: COMPLETION FUNNEL ── \*\/}.*?(?=\Z)', '', content, flags=re.DOTALL)
# Wait, my previous regex stripped the end of the file. Let's fix that.
# The end of the file has HELPER COMPONENTS
end_of_file = """
      </div>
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

export default AnalyticsDashboard;
"""

# Instead of blindly replacing to the end of the file, let's just replace ROW 7
content = re.sub(r'\{\/\* ── ROW 7: COMPLETION FUNNEL ── \*\/}.*?(?=\{\/\* ── HELPER COMPONENTS ── \*\/})', '', content, flags=re.DOTALL)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Frontend AnalyticsDashboard.jsx updated successfully.")
