// Estados de un concurso. Espejo de Concurso.ESTADOS en Backend/backend/models.py.
export const ESTADOS_CONCURSO = Object.freeze({
  BORRADOR: "borrador",
  ACTIVO: "activo",
  FINALIZADO: "finalizado",
  CANCELADO: "cancelado",
});

const ETIQUETAS = Object.freeze({
  [ESTADOS_CONCURSO.BORRADOR]: "Borrador",
  [ESTADOS_CONCURSO.ACTIVO]: "Activo",
  [ESTADOS_CONCURSO.FINALIZADO]: "Finalizado",
  [ESTADOS_CONCURSO.CANCELADO]: "Cancelado",
});

export const etiquetaConcurso = (estado) => ETIQUETAS[estado] || estado;

/** Un concurso cerrado ya no se puede editar (el backend también lo rechaza). */
export const concursoCerrado = (estado) =>
  estado === ESTADOS_CONCURSO.FINALIZADO || estado === ESTADOS_CONCURSO.CANCELADO;

/**
 * An active concurso outside its dates (Concurso.recibe_postulaciones in the
 * backend is false): "antes" before it opens, "despues" once its closing day
 * passed; null while it receives postulaciones (or if it isn't active).
 */
export const fueraDePlazo = (concurso) => {
  if (!concurso || concurso.estado !== ESTADOS_CONCURSO.ACTIVO || concurso.recibe_postulaciones !== false) return null;
  return new Date(concurso.fecha_apertura) > new Date() ? "antes" : "despues";
};
