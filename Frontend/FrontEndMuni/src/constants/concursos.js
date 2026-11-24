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
