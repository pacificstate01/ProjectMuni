import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { adminAPI } from "../../services/api";
import { formatFecha, formatFechaHora } from "../../utils/formHelpers";

const POR_PAGINA = 20;

// "Postulantes" tab of the panel: read-only list with server-side search and pagination
const TabPostulantes = () => {
  const navigate = useNavigate();
  const [texto, setTexto] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ count: 0, results: [] });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const ultimaConsulta = useRef(0);
  const totalPaginas = Math.max(1, Math.ceil(datos.count / POR_PAGINA));

  // The search waits for the user to stop typing
  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(texto.trim());
      setPagina(1);
    }, 400);
    return () => clearTimeout(t);
  }, [texto]);

  useEffect(() => {
    const consulta = ++ultimaConsulta.current;
    setCargando(true);
    adminAPI.getPostulantes({ page: pagina, ...(busqueda ? { search: busqueda } : {}) })
      .then((res) => {
        if (consulta !== ultimaConsulta.current) return;
        setDatos(res.data);
        setError("");
      })
      .catch((err) => {
        if (consulta !== ultimaConsulta.current) return;
        setDatos({ count: 0, results: [] });
        setError(err.response?.data?.error || "No se pudieron cargar los postulantes.");
      })
      .finally(() => {
        if (consulta === ultimaConsulta.current) setCargando(false);
      });
  }, [busqueda, pagina]);

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-4">Postulantes</h2>

      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
        <div className="w-full md:w-1/2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
          <input
            type="text"
            placeholder="Nombre, razón social, RUT o correo"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <span className="text-sm text-gray-600">
          {datos.count} {datos.count === 1 ? "postulante" : "postulantes"}
          {busqueda ? " con la búsqueda" : ""}
        </span>
      </div>

      {error ? (
        <p className="text-center text-red-600 py-8">{error}</p>
      ) : datos.results.length === 0 ? (
        <p className="text-center text-gray-500 py-8">
          {cargando ? "Cargando..." : busqueda ? "No hay postulantes que coincidan con la búsqueda" : "No hay postulantes registrados"}
        </p>
      ) : (
        <div className={`overflow-x-auto transition-opacity ${cargando ? "opacity-50" : ""}`}>
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="py-2 pr-4 font-medium">Postulante</th>
                <th className="py-2 pr-4 font-medium">RUT / Pasaporte</th>
                <th className="py-2 pr-4 font-medium">Correo electrónico</th>
                <th className="py-2 pr-4 font-medium text-center">Postulaciones</th>
                <th className="py-2 pr-4 font-medium">Registro</th>
                <th className="py-2 pr-4 font-medium">Última actividad</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {datos.results.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-gray-800 flex items-center gap-2">
                      {p.nombre}
                      {!p.is_active && (
                        <span className="bg-gray-500 text-white px-2 py-0.5 rounded text-xs font-normal">Deshabilitado</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">{p.tipo_persona}</div>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">{p.identificacion || "—"}</td>
                  <td className="py-3 pr-4">{p.email}</td>
                  <td className="py-3 pr-4 text-center" title="Total (enviadas al menos una vez)">
                    {p.total_postulaciones} <span className="text-gray-500">({p.enviadas} enviadas)</span>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">{formatFecha(p.fecha_registro)}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">{formatFechaHora(p.ultima_actividad) || "—"}</td>
                  <td className="py-3">
                    <button
                      onClick={() => navigate(`/admin/postulantes/${p.id}`)}
                      className="px-4 py-2 rounded text-sm font-medium border border-blue-300 text-blue-700 bg-white hover:bg-blue-50 whitespace-nowrap"
                    >
                      Ver ficha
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
  );
};

export default TabPostulantes;
