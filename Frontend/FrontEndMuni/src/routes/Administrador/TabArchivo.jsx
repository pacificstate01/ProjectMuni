import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { adminAPI } from "../../services/api";
import { ESTADOS, etiquetaEstado, etiquetaPostulacion } from "../../constants/estados";
import { etiquetaConcurso } from "../../constants/concursos";
import { formatFecha, formatFechaHora, formatearRut } from "../../utils/formHelpers";
import Swal from "../../utils/swal";

const POR_PAGINA = 50;
const COLOR_ESTADO = {
  [ESTADOS.ADMISIBLE]: "bg-green-100 text-green-800",
  [ESTADOS.NO_ADMISIBLE]: "bg-red-100 text-red-800",
  [ESTADOS.ANULADA]: "bg-gray-200 text-gray-700",
};

/**
 * "Historial" view of the Concursos and Postulaciones sections: finished
 * concursos the Inspector Jefe archived, by year, with their postulaciones
 * (read-only). They no longer appear among the current ones.
 */
const TabArchivo = ({ adminUser, titulo = "Historial", modo = "concursos" }) => {
  // concursos: the archived concursos and their postulaciones; postulaciones: every
  // postulación in the Historial (archived by itself or with its concurso)
  const esConcursos = modo === "concursos";
  const navigate = useNavigate();
  const puedeDesarchivar = adminUser?.is_superuser || adminUser?.can_create_admins;
  const [concursos, setConcursos] = useState([]);
  const [anio, setAnio] = useState(null);
  const [filtroConcurso, setFiltroConcurso] = useState("");
  const [texto, setTexto] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ count: 0, results: [], conteo_estados: {}, anios: [] });
  const [recarga, setRecarga] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const ultimaConsulta = useRef(0);

  const cargarConcursos = () =>
    adminAPI.getConcursos({ archivado: "true" })
      .then((data) => {
        const lista = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
        setConcursos(lista);
        setAnio((actual) => {
          const anios = [...new Set(lista.map((c) => c.anio))].sort((a, b) => b - a);
          return anios.includes(actual) ? actual : anios[0] ?? null;
        });
      })
      .catch(() => setError("No se pudo cargar el archivo."));

  useEffect(() => {
    if (esConcursos) cargarConcursos();
    else setCargando(false);
    // Only when it mounts: AdminDashboard remounts it (key) when the mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The search waits for the user to stop typing
  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(texto.trim());
      setPagina(1);
    }, 400);
    return () => clearTimeout(t);
  }, [texto]);

  useEffect(() => {
    if (esConcursos && anio === null) {
      setCargando(false);
      return;
    }
    const consulta = ++ultimaConsulta.current;
    const params = { archivada: "true", page: pagina };
    if (anio !== null) params.anio = anio;
    if (esConcursos) params.concurso_archivado = "true";
    if (filtroConcurso) params.concurso = filtroConcurso;
    if (busqueda) params.search = busqueda;
    setCargando(true);
    adminAPI.getPostulaciones(params)
      .then((data) => {
        if (consulta !== ultimaConsulta.current) return;
        setDatos({ count: data?.count || 0, results: data?.results || [], conteo_estados: data?.conteo_estados || {},
          anios: data?.anios || [] });
        // Postulaciones view: start at the most recent year of the Historial
        if (!esConcursos && anio === null && data?.anios?.length) setAnio(data.anios[0]);
        setError("");
      })
      .catch(() => {
        if (consulta === ultimaConsulta.current) setError("No se pudieron cargar las postulaciones archivadas.");
      })
      .finally(() => {
        if (consulta === ultimaConsulta.current) setCargando(false);
      });
  }, [anio, filtroConcurso, busqueda, pagina, recarga, esConcursos]);

  const anios = esConcursos ? [...new Set(concursos.map((c) => c.anio))].sort((a, b) => b - a) : datos.anios;
  const delAnio = concursos.filter((c) => c.anio === anio);
  const totalPaginas = Math.max(1, Math.ceil(datos.count / POR_PAGINA));

  const elegirAnio = (valor) => {
    setAnio(valor);
    setFiltroConcurso("");
    setPagina(1);
  };

  const desarchivar = async (concurso) => {
    const { isConfirmed } = await Swal.fire({
      title: "¿Desarchivar concurso?",
      text: `"${concurso.nombre}" y sus postulaciones vuelven a los vigentes.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sí, desarchivar",
    });
    if (!isConfirmed) return;
    try {
      await adminAPI.desarchivarConcurso(concurso.id);
      Swal.fire("Desarchivado", "El concurso volvió a los vigentes.", "success");
      setFiltroConcurso("");
      cargarConcursos();
    } catch (err) {
      Swal.fire({ title: "Error", text: err.response?.data?.error || "No se pudo desarchivar el concurso.", icon: "error" });
    }
  };

  const desarchivarPostulacion = async (p) => {
    const { isConfirmed } = await Swal.fire({
      title: "¿Desarchivar postulación?",
      text: `La postulación ${p.codigo_folio || ""} vuelve a las vigentes.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sí, desarchivar",
    });
    if (!isConfirmed) return;
    try {
      await adminAPI.desarchivarPostulacion(p.id);
      Swal.fire("Desarchivada", "La postulación volvió a las vigentes.", "success");
      setRecarga((n) => n + 1);
    } catch (err) {
      Swal.fire({ title: "Error", text: err.response?.data?.error || "No se pudo desarchivar la postulación.", icon: "error" });
    }
  };

  const vacio = esConcursos ? concursos.length === 0 : anio === null && datos.results.length === 0;
  if (!cargando && vacio) {
    return (
      <div>
        <h2 className="text-2xl font-bold text-gray-800 mb-4">{titulo}</h2>
        <p className="text-center text-gray-500 py-12">
          {error || (esConcursos
            ? "El historial está vacío. Un concurso finalizado o cancelado, con todas sus postulaciones resueltas, se archiva con el botón \"Archivar\" de la sección Concursos (Vigentes)."
            : "El historial está vacío. Una postulación admisible, no admisible o anulada se archiva con el botón \"Archivar\" de la sección Postulaciones (Vigentes).")}
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">{titulo}</h2>
          <p className="text-sm text-gray-600">
            {esConcursos ? "Concursos terminados y sus postulaciones, por año." : "Postulaciones con resultado final, por año."}
            {" "}Solo consulta.
          </p>
        </div>
        <div className="pestanas" role="tablist" aria-label="Año">
          {anios.map((a) => (
            <button
              key={a}
              role="tab"
              aria-selected={a === anio}
              onClick={() => elegirAnio(a)}
              className={`pestana ${a === anio ? "pestana-activa" : ""}`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {/* Archived concursos of the year */}
      {esConcursos && (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {delAnio.map((c) => (
          <div key={c.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-gray-900">{c.nombre}</h3>
              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 whitespace-nowrap">
                {etiquetaConcurso(c.estado)}
              </span>
            </div>
            <p className="text-xs text-gray-600 mt-1">
              {formatFecha(c.fecha_apertura)} al {formatFecha(c.fecha_cierre)} · {c.total_postulaciones}{" "}
              {c.total_postulaciones === 1 ? "postulación" : "postulaciones"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Archivado el {formatFechaHora(c.fecha_archivado)}
              {c.archivado_por_nombre ? ` por ${c.archivado_por_nombre}` : ""}
            </p>
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => {
                  setFiltroConcurso(String(c.id));
                  setPagina(1);
                }}
                className="btn btn-secundario btn-chico"
              >
                Ver postulaciones
              </button>
              {puedeDesarchivar && (
                <button
                  onClick={() => desarchivar(c)}
                  className="btn btn-secundario btn-chico"
                >
                  Desarchivar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Postulaciones of the year (or of one concurso) */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-4">
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          {esConcursos && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Concurso</label>
            <select
              value={filtroConcurso}
              onChange={(e) => {
                setFiltroConcurso(e.target.value);
                setPagina(1);
              }}
              className="w-full sm:w-64 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Todos los de {anio}</option>
              {delAnio.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
            <input
              type="text"
              placeholder="Folio, institución o RUT"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="w-full sm:w-64 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {[ESTADOS.ADMISIBLE, ESTADOS.NO_ADMISIBLE, ESTADOS.ANULADA].map((e) => (
            <span key={e} className={`px-2 py-1 rounded-full ${COLOR_ESTADO[e]}`}>
              {etiquetaEstado(e)}: <strong>{datos.conteo_estados[e] || 0}</strong>
            </span>
          ))}
        </div>
      </div>

      {error ? (
        <p className="text-center text-red-600 py-8">{error}</p>
      ) : datos.results.length === 0 ? (
        <p className="text-center text-gray-500 py-8">
          {cargando ? "Cargando..." : "No hay postulaciones archivadas con estos filtros"}
        </p>
      ) : (
        <div className={`overflow-x-auto transition-opacity ${cargando ? "opacity-50" : ""}`}>
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="py-2 pr-4 font-medium">Folio</th>
                <th className="py-2 pr-4 font-medium">Institución</th>
                <th className="py-2 pr-4 font-medium">Concurso</th>
                <th className="py-2 pr-4 font-medium">Resultado</th>
                <th className="py-2 pr-4 font-medium">Enviada</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {datos.results.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap">{p.codigo_folio || "—"}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-gray-800">{p.nombre_institucion || p.usuario_nombre || "—"}</div>
                    <div className="text-xs text-gray-500">{formatearRut(p.rut_institucion)}</div>
                  </td>
                  <td className="py-3 pr-4">{p.concurso_nombre}</td>
                  <td className="py-3 pr-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${COLOR_ESTADO[p.estado] || "bg-gray-100 text-gray-700"}`}>
                      {etiquetaPostulacion(p)}
                    </span>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">{formatFechaHora(p.fecha_envio) || "—"}</td>
                  <td className="py-3">
                    <button
                      onClick={() => navigate(`/admin/revisar-postulacion/${p.id}`, {
                        state: { volverState: { tab: esConcursos ? "concursos" : "postulaciones", historial: true } },
                      })}
                      className="btn btn-secundario whitespace-nowrap"
                    >
                      Ver
                    </button>
                    {!esConcursos && puedeDesarchivar && p.archivada && !p.concurso_archivado && (
                      <button
                        onClick={() => desarchivarPostulacion(p)}
                        className="btn btn-secundario whitespace-nowrap ml-2"
                      >
                        Desarchivar
                      </button>
                    )}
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
  );
};

export default TabArchivo;
