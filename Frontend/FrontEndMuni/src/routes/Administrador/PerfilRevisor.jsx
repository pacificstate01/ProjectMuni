import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { adminAPI } from "../../services/api";
import { formatFecha, formatFechaHora, formatDuracion, formatearRut } from "../../utils/formHelpers";
import CampoFecha from "../../components/forms/CampoFecha";

const POR_PAGINA = 20;

// Search bar of the profile: applies to both tables (postulaciones and movimientos)
const FILTROS_VACIOS = { folio: "", postulante: "", concurso: "", anio: "", fecha_desde: "", fecha_hasta: "" };
const CLASE_CAMPO = "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

// Are the last 5 reviews faster than the earlier ones?
const tendencia = (t) => {
  if (!t.promedio_ultimas_5_segundos || !t.promedio_anteriores_segundos) {
    return { texto: "Se calcula con más de 5 revisiones", clase: "text-gray-500" };
  }
  const cambio = Math.round(((t.promedio_ultimas_5_segundos - t.promedio_anteriores_segundos) / t.promedio_anteriores_segundos) * 100);
  if (cambio <= -5) return { texto: `Mejorando: las últimas 5 tomaron ${-cambio}% menos`, clase: "text-green-700" };
  if (cambio >= 5) return { texto: `Más lentas: las últimas 5 tomaron ${cambio}% más`, clase: "text-orange-700" };
  return { texto: "Estable: similar a sus revisiones anteriores", clase: "text-gray-700" };
};

// Each card filters the "Postulaciones revisadas" table by what the reviewer did ("" = all of them)
const TARJETAS = [
  { key: "postulaciones_atendidas", label: "Postulaciones atendidas", color: "blue", decision: "" },
  { key: "revisiones_iniciadas", label: "Revisiones iniciadas", color: "purple", decision: "en_revision" },
  { key: "admisibles", label: "Admisibles", color: "green", decision: "admisible" },
  { key: "no_admisibles", label: "No admisibles", color: "red", decision: "no_admisible" },
  { key: "subsanaciones_solicitadas", label: "Subsanaciones solicitadas", color: "orange", decision: "requiere_subsanacion" },
  { key: "anuladas", label: "Anuladas", color: "gray", decision: "anulada" },
];
const TITULO_FILTRO = {
  "": "Todas las postulaciones que atendió",
  en_revision: "Postulaciones cuya revisión inició",
  admisible: "Postulaciones que declaró admisibles",
  no_admisible: "Postulaciones que declaró no admisibles",
  requiere_subsanacion: "Postulaciones a las que pidió subsanación",
  anulada: "Postulaciones que anuló",
};
const COLOR_ESTADO = {
  enviada: "bg-blue-100 text-blue-800",
  en_revision: "bg-purple-100 text-purple-800",
  requiere_subsanacion: "bg-orange-100 text-orange-800",
  admisible: "bg-green-100 text-green-800",
  no_admisible: "bg-red-100 text-red-800",
  anulada: "bg-gray-200 text-gray-700",
};

// Literal classes so Tailwind keeps them
const COLORES = {
  purple: "bg-purple-50 border-purple-200 text-purple-700",
  green: "bg-green-50 border-green-200 text-green-700",
  red: "bg-red-50 border-red-200 text-red-700",
  orange: "bg-orange-50 border-orange-200 text-orange-700",
  gray: "bg-gray-50 border-gray-200 text-gray-700",
  blue: "bg-blue-50 border-blue-200 text-blue-700",
};

const PerfilRevisor = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [perfil, setPerfil] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [decision, setDecision] = useState("");
  const [paginaRev, setPaginaRev] = useState(1);
  const [revisadas, setRevisadas] = useState({ count: 0, results: [] });
  const [cargandoRev, setCargandoRev] = useState(true);

  // What is typed in the search bar, and what is requested (text waits until typing stops)
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [aplicados, setAplicados] = useState(FILTROS_VACIOS);
  useEffect(() => {
    const t = setTimeout(() => setAplicados(filtros), 400);
    return () => clearTimeout(t);
  }, [filtros]);
  const claveFiltros = JSON.stringify(aplicados);
  const hayFiltros = Object.values(filtros).some(Boolean);
  const cambiarFiltro = (campo, valor) => {
    setFiltros((f) => ({ ...f, [campo]: valor }));
    setPagina(1);
    setPaginaRev(1);
  };
  const limpiarFiltros = () => {
    setFiltros(FILTROS_VACIOS);
    setPagina(1);
    setPaginaRev(1);
  };

  // Postulaciones the reviewer worked on, filtered by the chosen card and the search bar
  useEffect(() => {
    let vigente = true;
    setCargandoRev(true);
    const params = Object.fromEntries(Object.entries(JSON.parse(claveFiltros)).filter(([, v]) => v));
    adminAPI.getPostulacionesRevisor(id, { decision, page: paginaRev, ...params })
      .then((res) => vigente && setRevisadas(res.data))
      .catch(() => vigente && setRevisadas({ count: 0, results: [] }))
      .finally(() => vigente && setCargandoRev(false));
    return () => {
      vigente = false;
    };
  }, [id, decision, paginaRev, claveFiltros]);

  const elegirTarjeta = (valor) => {
    // Clicking the active card again shows them all
    setDecision((actual) => (actual === valor ? "" : valor));
    setPaginaRev(1);
  };

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    const params = Object.fromEntries(Object.entries(JSON.parse(claveFiltros)).filter(([, v]) => v));
    adminAPI.getPerfilRevisor(id, pagina, params)
      .then((res) => {
        if (!vigente) return;
        setPerfil(res.data);
        setError("");
      })
      .catch((err) => {
        if (vigente) setError(err.response?.data?.error || "No se pudo cargar el perfil.");
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [id, pagina, claveFiltros]);

  const cuenta = perfil?.cuenta;
  const estadisticas = perfil?.estadisticas || {};
  const tiempos = perfil?.tiempos || {};
  const opciones = perfil?.opciones_filtro || { concursos: [], anios: [] };
  const tend = tendencia(tiempos);
  const movimientos = perfil?.movimientos || { count: 0, results: [] };
  const totalPaginas = Math.max(1, Math.ceil(movimientos.count / POR_PAGINA));
  const totalPaginasRev = Math.max(1, Math.ceil(revisadas.count / POR_PAGINA));

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Perfil del revisor</h1>
          <button
            onClick={() => navigate("/admin/dashboard", { state: { tab: "inspectors" } })}
            className="btn btn-secundario"
          >
            ← Volver al Panel
          </button>
        </div>

        {error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>
        ) : !perfil ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Cargando...</p>
          </div>
        ) : (
          <>
            {/* Account */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <h2 className="text-xl font-semibold text-gray-800">{cuenta.nombre}</h2>
                <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-semibold">{cuenta.rol}</span>
                <span className={`px-2 py-1 rounded text-xs font-semibold ${cuenta.is_active ? "bg-green-100 text-green-800" : "bg-gray-500 text-white"}`}>
                  {cuenta.is_active ? "Activo" : "Deshabilitado"}
                </span>
              </div>
              <dl className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                <div><dt className="text-gray-500">Correo electrónico</dt><dd className="text-gray-800">{cuenta.email}</dd></div>
                <div><dt className="text-gray-500">RUT</dt><dd className="text-gray-800">{formatearRut(cuenta.rut_completo) || "—"}</dd></div>
                <div><dt className="text-gray-500">Creado por</dt><dd className="text-gray-800">{cuenta.creado_por || "—"}</dd></div>
                <div><dt className="text-gray-500">Fecha de creación</dt><dd className="text-gray-800">{formatFecha(cuenta.fecha_creacion) || "—"}</dd></div>
                <div><dt className="text-gray-500">Último acceso</dt><dd className="text-gray-800">{formatFechaHora(cuenta.ultimo_acceso) || "Nunca"}</dd></div>
                <div><dt className="text-gray-500">Último movimiento</dt><dd className="text-gray-800">{formatFechaHora(estadisticas.ultimo_movimiento) || "—"}</dd></div>
              </dl>
            </div>

            {/* Review times: from "Iniciar revisión" to the decision */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h3 className="text-lg font-semibold text-gray-800">Tiempos de revisión</h3>
                <span className="text-xs text-gray-500">
                  Desde «Iniciar revisión» hasta su decisión · {tiempos.revisiones_medidas ?? 0} revisiones medidas
                </span>
              </div>
              {!tiempos.revisiones_medidas ? (
                <p className="text-sm text-gray-500">Todavía no tiene revisiones terminadas para medir.</p>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    ["Promedio", tiempos.promedio_segundos],
                    ["Última revisión", tiempos.ultima_segundos],
                    ["Más rápida", tiempos.mejor_segundos],
                  ].map(([etiqueta, segundos]) => (
                    <div key={etiqueta} className="rounded-lg border border-purple-200 bg-purple-50 p-3 text-center">
                      <div className="font-mono text-xl font-bold text-purple-800 tabular-nums">{formatDuracion(segundos)}</div>
                      <div className="text-xs font-semibold text-purple-700 mt-1">{etiqueta}</div>
                    </div>
                  ))}
                  <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 flex flex-col items-center justify-center text-center">
                    <div className={`text-sm font-semibold ${tend.clase}`}>{tend.texto}</div>
                    <div className="text-xs text-gray-500 mt-1">Tendencia</div>
                  </div>
                </div>
              )}
            </div>

            {/* Statistics: each card filters the table below */}
            <p className="text-xs text-gray-500 mb-2">Haga clic en una tarjeta para ver esas postulaciones.</p>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
              {TARJETAS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => elegirTarjeta(t.decision)}
                  aria-pressed={decision === t.decision}
                  className={`border rounded-lg p-3 text-center shadow-sm transition hover:shadow-md hover:-translate-y-0.5 ${COLORES[t.color]} ${
                    decision === t.decision ? "ring-2 ring-offset-1 ring-current" : ""
                  }`}
                >
                  <div className="text-2xl font-bold leading-none mb-1">{estadisticas[t.key] ?? 0}</div>
                  <div className="text-xs font-semibold">{t.label}</div>
                </button>
              ))}
            </div>

            {/* Search bar: for both tables */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-lg font-semibold text-gray-800">Buscar en su historial</h3>
                {hayFiltros && (
                  <button type="button" onClick={limpiarFiltros} className="btn-enlace text-sm">Limpiar filtros</button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Folio</label>
                  <input type="text" value={filtros.folio} onChange={(e) => cambiarFiltro("folio", e.target.value)}
                    placeholder="Ej: PO2605" className={CLASE_CAMPO} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Postulante</label>
                  <input type="text" value={filtros.postulante} onChange={(e) => cambiarFiltro("postulante", e.target.value)}
                    placeholder="Institución, nombre, RUT o correo" className={CLASE_CAMPO} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Concurso</label>
                  <select value={filtros.concurso} onChange={(e) => cambiarFiltro("concurso", e.target.value)} className={CLASE_CAMPO}>
                    <option value="">Todos</option>
                    {opciones.concursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Año</label>
                  <select value={filtros.anio} onChange={(e) => cambiarFiltro("anio", e.target.value)} className={CLASE_CAMPO}>
                    <option value="">Todos</option>
                    {opciones.anios.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Desde</label>
                  <CampoFecha value={filtros.fecha_desde} onChange={(v) => cambiarFiltro("fecha_desde", v || "")}
                    max={filtros.fecha_hasta || undefined} ariaLabel="Desde" inputClassName={CLASE_CAMPO} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Hasta</label>
                  <CampoFecha value={filtros.fecha_hasta} onChange={(v) => cambiarFiltro("fecha_hasta", v || "")}
                    min={filtros.fecha_desde || undefined} ariaLabel="Hasta" inputClassName={CLASE_CAMPO} />
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Las fechas y el año son los de su acción (cuándo revisó o decidió). Se aplican a las postulaciones y a los movimientos.
              </p>
            </div>

            {/* Postulaciones the reviewer worked on */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-lg font-semibold text-gray-800">
                  Postulaciones revisadas <span className="text-sm font-normal text-gray-500">({revisadas.count})</span>
                </h3>
                <div className="flex items-center gap-3 text-sm text-gray-600">
                  <span>{TITULO_FILTRO[decision]}</span>
                  {decision && (
                    <button type="button" onClick={() => elegirTarjeta("")} className="btn-enlace">
                      Ver todas
                    </button>
                  )}
                </div>
              </div>
              {revisadas.results.length === 0 ? (
                <p className="text-center text-gray-500 py-6">
                  {cargandoRev ? "Cargando..." : "No hay postulaciones con estos filtros."}
                </p>
              ) : (
                <div className={`overflow-x-auto transition-opacity ${cargandoRev ? "opacity-50" : ""}`}>
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-500 border-b">
                        <th className="py-2 pr-4 font-medium">Folio</th>
                        <th className="py-2 pr-4 font-medium">Postulante</th>
                        <th className="py-2 pr-4 font-medium">Concurso</th>
                        <th className="py-2 pr-4 font-medium">Lo que hizo</th>
                        <th className="py-2 pr-4 font-medium whitespace-nowrap">Tiempo de revisión</th>
                        <th className="py-2 pr-4 font-medium">Estado actual</th>
                        <th className="py-2 font-medium"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {revisadas.results.map((f) => (
                        <tr key={f.postulacion_id} className="border-b last:border-0 align-top">
                          <td className="py-2 pr-4 font-mono text-xs whitespace-nowrap">{f.folio || "—"}</td>
                          <td className="py-2 pr-4">{f.postulante}</td>
                          <td className="py-2 pr-4">{f.concurso}</td>
                          <td className="py-2 pr-4">
                            <div className="font-medium text-gray-800">{f.accion_label}</div>
                            <div className="text-xs text-gray-500">{formatFechaHora(f.fecha_accion)}</div>
                          </td>
                          <td className="py-2 pr-4 font-mono text-xs tabular-nums whitespace-nowrap">
                            {f.tiempo_revision_segundos != null ? formatDuracion(f.tiempo_revision_segundos) : "—"}
                          </td>
                          <td className="py-2 pr-4">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${COLOR_ESTADO[f.estado_actual] || "bg-gray-100 text-gray-700"}`}>
                              {f.estado_actual_label}
                            </span>
                          </td>
                          <td className="py-2">
                            <button
                              onClick={() => navigate(`/admin/revisar-postulacion/${f.postulacion_id}`, { state: { volver: `/admin/revisores/${id}` } })}
                              className="btn-enlace whitespace-nowrap"
                            >
                              Ver postulación
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {totalPaginasRev > 1 && (
                <div className="flex items-center justify-center gap-4 mt-6">
                  <button
                    onClick={() => setPaginaRev((n) => Math.max(1, n - 1))}
                    disabled={paginaRev <= 1 || cargandoRev}
                    className="btn btn-secundario"
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-gray-600">Página {paginaRev} de {totalPaginasRev}</span>
                  <button
                    onClick={() => setPaginaRev((n) => Math.min(totalPaginasRev, n + 1))}
                    disabled={paginaRev >= totalPaginasRev || cargandoRev}
                    className="btn btn-secundario"
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </div>

            {/* State changes */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Movimientos <span className="text-sm font-normal text-gray-500">({movimientos.count} cambios de estado)</span>
              </h3>
              {movimientos.results.length === 0 ? (
                <p className="text-center text-gray-500 py-6">
                  {hayFiltros ? "No hay movimientos con estos filtros." : "Este revisor todavía no tiene movimientos."}
                </p>
              ) : (
                <div className={`overflow-x-auto transition-opacity ${cargando ? "opacity-50" : ""}`}>
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-500 border-b">
                        <th className="py-2 pr-4 font-medium">Fecha</th>
                        <th className="py-2 pr-4 font-medium">Folio</th>
                        <th className="py-2 pr-4 font-medium">Concurso</th>
                        <th className="py-2 pr-4 font-medium">Cambio de estado</th>
                        <th className="py-2 pr-4 font-medium">Motivo</th>
                        <th className="py-2 font-medium"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientos.results.map((m) => (
                        <tr key={m.id} className="border-b last:border-0 align-top">
                          <td className="py-2 pr-4 whitespace-nowrap">{formatFechaHora(m.fecha)}</td>
                          <td className="py-2 pr-4 font-mono text-xs">{m.folio || "—"}</td>
                          <td className="py-2 pr-4">{m.concurso}</td>
                          <td className="py-2 pr-4 whitespace-nowrap">
                            {m.estado_anterior_label || "—"} → <strong>{m.estado_nuevo_label}</strong>
                          </td>
                          <td className="py-2 pr-4 text-gray-600 max-w-xs break-words">{m.motivo || "—"}</td>
                          <td className="py-2">
                            <button
                              onClick={() => navigate(`/admin/revisar-postulacion/${m.postulacion_id}`, { state: { volver: `/admin/revisores/${id}` } })}
                              className="btn-enlace whitespace-nowrap"
                            >
                              Ver postulación
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {totalPaginas > 1 && (
                <div className="flex items-center justify-center gap-4 mt-6">
                  <button
                    onClick={() => setPagina((n) => Math.max(1, n - 1))}
                    disabled={pagina <= 1 || cargando}
                    className="btn btn-secundario"
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-gray-600">Página {pagina} de {totalPaginas}</span>
                  <button
                    onClick={() => setPagina((n) => Math.min(totalPaginas, n + 1))}
                    disabled={pagina >= totalPaginas || cargando}
                    className="btn btn-secundario"
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PerfilRevisor;
