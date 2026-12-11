import { ESTADOS_CONCURSO, etiquetaConcurso, fueraDePlazo } from "../constants/concursos";
import { formatFecha } from "../utils/formHelpers";

const COLORES = {
  [ESTADOS_CONCURSO.BORRADOR]: "bg-yellow-100 text-yellow-800",
  [ESTADOS_CONCURSO.ACTIVO]: "bg-green-100 text-green-800",
  [ESTADOS_CONCURSO.FINALIZADO]: "bg-blue-100 text-blue-800",
  [ESTADOS_CONCURSO.CANCELADO]: "bg-red-100 text-red-800",
};

/** Etiqueta con el estado del concurso (no el de la postulación). */
export const EstadoConcursoBadge = ({ estado, prefijo = "" }) => {
  if (!estado) return null;
  return (
    <span className={`inline-block px-2 py-1 rounded text-xs font-bold ${COLORES[estado] || "bg-gray-100 text-gray-800"}`}>
      {prefijo}{etiquetaConcurso(estado)}
    </span>
  );
};

/**
 * Aviso destacado cuando el concurso ya está cancelado o finalizado, o cuando
 * sigue activo pero fuera de sus fechas (pasar `concurso` completo para eso).
 */
export const AvisoConcursoCerrado = ({ estado, concurso = null }) => {
  const plazo = fueraDePlazo(concurso);
  if (plazo === "antes") {
    return (
      <div role="status" className="bg-amber-50 text-amber-800 p-4 mb-6 rounded-xl border border-amber-200 text-sm">
        <strong>Concurso aún no abierto.</strong> Recibe postulaciones desde el {formatFecha(concurso.fecha_apertura)}.
      </div>
    );
  }
  if (plazo === "despues") {
    return (
      <div role="status" className="bg-blue-50 text-blue-800 p-4 mb-6 rounded-xl border border-blue-200 text-sm">
        <strong>Plazo cerrado.</strong> El concurso recibió postulaciones hasta el {formatFecha(concurso.fecha_cierre)}.
      </div>
    );
  }
  if (estado === ESTADOS_CONCURSO.CANCELADO) {
    return (
      <div role="status" className="bg-red-50 text-red-800 p-4 mb-6 rounded-xl border border-red-200 text-sm">
        <strong>Concurso cancelado.</strong> Los datos de esta postulación se mantienen disponibles para consulta.
      </div>
    );
  }
  if (estado === ESTADOS_CONCURSO.FINALIZADO) {
    return (
      <div role="status" className="bg-blue-50 text-blue-800 p-4 mb-6 rounded-xl border border-blue-200 text-sm">
        <strong>Concurso finalizado.</strong> Ya no recibe nuevas postulaciones.
      </div>
    );
  }
  return null;
};
