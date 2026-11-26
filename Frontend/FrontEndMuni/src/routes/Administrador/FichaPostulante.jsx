import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { adminAPI } from "../../services/api";
import { ESTADOS } from "../../constants/estados";
import { formatFecha, formatFechaHora } from "../../utils/formHelpers";

const COLOR_ESTADO = {
  [ESTADOS.BORRADOR]: "bg-yellow-100 text-yellow-800",
  [ESTADOS.ENVIADA]: "bg-blue-100 text-blue-800",
  [ESTADOS.EN_REVISION]: "bg-purple-100 text-purple-800",
  [ESTADOS.REQUIERE_SUBSANACION]: "bg-orange-100 text-orange-800",
  [ESTADOS.ADMISIBLE]: "bg-green-100 text-green-800",
  [ESTADOS.NO_ADMISIBLE]: "bg-red-100 text-red-800",
  [ESTADOS.ANULADA]: "bg-gray-200 text-gray-700",
};

const formatMonto = (n) => (n === null || n === undefined ? "—" : `$${Number(n).toLocaleString("es-CL")}`);

const Dato = ({ etiqueta, children }) => (
  <div>
    <dt className="text-gray-500">{etiqueta}</dt>
    <dd className="text-gray-800">{children || "—"}</dd>
  </div>
);

// Read-only file of an applicant: personal data and every postulación with its history
const FichaPostulante = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [ficha, setFicha] = useState(null);
  const [error, setError] = useState("");
  const [abiertos, setAbiertos] = useState({});

  useEffect(() => {
    let vigente = true;
    adminAPI.getPostulante(id)
      .then((res) => vigente && setFicha(res.data))
      .catch((err) => vigente && setError(err.response?.data?.error || "No se pudo cargar la ficha del postulante."));
    return () => {
      vigente = false;
    };
  }, [id]);

  const datos = ficha?.datos;
  const resumen = ficha?.resumen;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Ficha del postulante</h1>
          <button
            onClick={() => navigate("/admin/dashboard", { state: { tab: "postulantes" } })}
            className="px-4 py-2 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-sm font-medium shadow-sm"
          >
            ← Volver al Panel
          </button>
        </div>

        {error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>
        ) : !ficha ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Cargando...</p>
          </div>
        ) : (
          <>
            {/* Personal data */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <h2 className="text-xl font-semibold text-gray-800">{datos.nombre}</h2>
                <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-semibold">{datos.tipo_persona}</span>
                <span className={`px-2 py-1 rounded text-xs font-semibold ${datos.is_active ? "bg-green-100 text-green-800" : "bg-gray-500 text-white"}`}>
                  {datos.is_active ? "Activo" : "Deshabilitado"}
                </span>
              </div>
              <dl className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                {datos.es_juridica && <Dato etiqueta="Representante">{datos.representante}</Dato>}
                <Dato etiqueta="RUT / Pasaporte">{datos.identificacion}</Dato>
                <Dato etiqueta="Correo electrónico">{datos.email}</Dato>
                <Dato etiqueta="Fecha de registro">{formatFecha(datos.fecha_registro)}</Dato>
                <Dato etiqueta="Último acceso">{formatFechaHora(datos.ultimo_acceso) || "Nunca"}</Dato>
              </dl>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              {[
                ["Postulaciones", resumen.total, "bg-blue-50 border-blue-200 text-blue-700"],
                ["Admisibles", resumen.admisibles, "bg-green-50 border-green-200 text-green-700"],
                ["No admisibles", resumen.no_admisibles, "bg-red-50 border-red-200 text-red-700"],
                ["En subsanación", resumen.en_subsanacion, "bg-orange-50 border-orange-200 text-orange-700"],
              ].map(([etiqueta, valor, clase]) => (
                <div key={etiqueta} className={`border rounded-lg p-3 text-center shadow-sm ${clase}`}>
                  <div className="text-2xl font-bold leading-none mb-1">{valor}</div>
                  <div className="text-xs font-semibold">{etiqueta}</div>
                </div>
              ))}
            </div>

            {/* Postulaciones */}
            <h3 className="text-lg font-semibold text-gray-800 mb-3">Postulaciones</h3>
            {ficha.postulaciones.length === 0 ? (
              <p className="bg-white rounded-lg border border-gray-200 text-center text-gray-500 py-8">
                Este postulante todavía no tiene postulaciones.
              </p>
            ) : (
              <div className="space-y-4">
                {ficha.postulaciones.map((p) => (
                  <div key={p.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
                    <div className="flex flex-wrap justify-between items-start gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-gray-800">{p.concurso}</h4>
                          {p.folio && (
                            <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-xs font-bold text-gray-700">{p.folio}</span>
                          )}
                          <span className={`px-2 py-1 rounded text-xs font-semibold ${COLOR_ESTADO[p.estado] || "bg-gray-100 text-gray-800"}`}>
                            {p.estado_label}
                          </span>
                        </div>
                        {p.titulo_proyecto && <p className="text-sm text-gray-600 mt-1">{p.titulo_proyecto}</p>}
                      </div>
                      {p.fecha_envio && (
                        <button
                          onClick={() => navigate(`/admin/revisar-postulacion/${p.id}`)}
                          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded text-sm"
                        >
                          Ver revisión
                        </button>
                      )}
                    </div>

                    <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 text-sm mt-4">
                      <Dato etiqueta="Iniciada">{formatFechaHora(p.fecha_creacion)}</Dato>
                      <Dato etiqueta="Enviada">{formatFechaHora(p.fecha_envio) || "No enviada"}</Dato>
                      <Dato etiqueta="Monto solicitado">{formatMonto(p.monto_solicitado)}</Dato>
                      <Dato etiqueta="Subsanaciones">{String(p.subsanaciones)}</Dato>
                      {p.fecha_evaluacion && (
                        <Dato etiqueta="Última decisión">
                          {formatFechaHora(p.fecha_evaluacion)}{p.evaluado_por ? ` · ${p.evaluado_por}` : ""}
                        </Dato>
                      )}
                    </dl>

                    {p.fecha_limite_subsanacion && (
                      <div className={`mt-4 text-sm rounded-md px-3 py-2 border ${p.subsanacion_expirada ? "bg-red-50 border-red-200 text-red-700" : "bg-orange-50 border-orange-200 text-orange-800"}`}>
                        Subsanación solicitada el {formatFecha(p.fecha_subsanacion)}. Plazo hasta el{" "}
                        <strong>{formatFechaHora(p.fecha_limite_subsanacion)}</strong>
                        {p.subsanacion_expirada ? " (vencido)." : ` (quedan ${p.dias_restantes_subsanacion} días).`}
                      </div>
                    )}

                    {p.historial.length > 0 && (
                      <div className="mt-4">
                        <button
                          onClick={() => setAbiertos((a) => ({ ...a, [p.id]: !a[p.id] }))}
                          className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                        >
                          {abiertos[p.id] ? "Ocultar historial" : `Ver historial (${p.historial.length})`}
                        </button>
                        {abiertos[p.id] && (
                          <ul className="mt-3 border-l-2 border-gray-200 pl-4 space-y-3">
                            {p.historial.map((h, i) => (
                              <li key={i} className="text-sm">
                                <div className="text-gray-800">
                                  {h.estado_anterior_label || "—"} → <strong>{h.estado_nuevo_label}</strong>
                                </div>
                                <div className="text-xs text-gray-500">
                                  {formatFechaHora(h.fecha)} · {h.usuario_nombre || h.origen_label}
                                </div>
                                {h.motivo && <div className="text-gray-600 mt-0.5">{h.motivo}</div>}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default FichaPostulante;
