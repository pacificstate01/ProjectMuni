import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { adminAPI } from "../../services/api";
import { formatFecha, formatFechaHora } from "../../utils/formHelpers";

const POR_PAGINA = 20;

const TARJETAS = [
  { key: "revisiones_iniciadas", label: "Revisiones iniciadas", color: "purple" },
  { key: "admisibles", label: "Admisibles", color: "green" },
  { key: "no_admisibles", label: "No admisibles", color: "red" },
  { key: "subsanaciones_solicitadas", label: "Subsanaciones solicitadas", color: "orange" },
  { key: "anuladas", label: "Anuladas", color: "gray" },
  { key: "postulaciones_atendidas", label: "Postulaciones atendidas", color: "blue" },
];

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

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    adminAPI.getPerfilRevisor(id, pagina)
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
  }, [id, pagina]);

  const cuenta = perfil?.cuenta;
  const estadisticas = perfil?.estadisticas || {};
  const movimientos = perfil?.movimientos || { count: 0, results: [] };
  const totalPaginas = Math.max(1, Math.ceil(movimientos.count / POR_PAGINA));

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Perfil del revisor</h1>
          <button
            onClick={() => navigate("/admin/dashboard", { state: { tab: "inspectors" } })}
            className="px-4 py-2 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-sm font-medium shadow-sm"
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
                <div><dt className="text-gray-500">RUT</dt><dd className="text-gray-800">{cuenta.rut_completo || "—"}</dd></div>
                <div><dt className="text-gray-500">Creado por</dt><dd className="text-gray-800">{cuenta.creado_por || "—"}</dd></div>
                <div><dt className="text-gray-500">Fecha de creación</dt><dd className="text-gray-800">{formatFecha(cuenta.fecha_creacion) || "—"}</dd></div>
                <div><dt className="text-gray-500">Último acceso</dt><dd className="text-gray-800">{formatFechaHora(cuenta.ultimo_acceso) || "Nunca"}</dd></div>
                <div><dt className="text-gray-500">Último movimiento</dt><dd className="text-gray-800">{formatFechaHora(estadisticas.ultimo_movimiento) || "—"}</dd></div>
              </dl>
            </div>

            {/* Statistics */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
              {TARJETAS.map((t) => (
                <div key={t.key} className={`border rounded-lg p-3 text-center shadow-sm ${COLORES[t.color]}`}>
                  <div className="text-2xl font-bold leading-none mb-1">{estadisticas[t.key] ?? 0}</div>
                  <div className="text-xs font-semibold">{t.label}</div>
                </div>
              ))}
            </div>

            {/* State changes */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Movimientos <span className="text-sm font-normal text-gray-500">({movimientos.count})</span>
              </h3>
              {movimientos.results.length === 0 ? (
                <p className="text-center text-gray-500 py-6">Este revisor todavía no tiene movimientos.</p>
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
                              onClick={() => navigate(`/admin/revisar-postulacion/${m.postulacion_id}`)}
                              className="text-blue-600 hover:text-blue-800 font-medium whitespace-nowrap"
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
                    className="px-4 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-gray-600">Página {pagina} de {totalPaginas}</span>
                  <button
                    onClick={() => setPagina((n) => Math.min(totalPaginas, n + 1))}
                    disabled={pagina >= totalPaginas || cargando}
                    className="px-4 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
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
