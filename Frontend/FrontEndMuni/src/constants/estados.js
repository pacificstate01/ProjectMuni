// Estados canónicos de una postulación (y de sus formularios F-2.A / F-2.B).
// Espejo de Backend/backend/estados.py: si cambias uno, cambia el otro.
// "Admisible" = cumple los requisitos para ser evaluada; NO significa que la
// subvención esté aprobada.

export const ESTADOS = Object.freeze({
  BORRADOR: "borrador",
  ENVIADA: "enviada",
  EN_REVISION: "en_revision",
  REQUIERE_SUBSANACION: "requiere_subsanacion",
  ADMISIBLE: "admisible",
  NO_ADMISIBLE: "no_admisible",
});

export const ETIQUETAS_ESTADO = Object.freeze({
  [ESTADOS.BORRADOR]: "Borrador",
  [ESTADOS.ENVIADA]: "Enviada",
  [ESTADOS.EN_REVISION]: "En revisión",
  [ESTADOS.REQUIERE_SUBSANACION]: "Requiere subsanación",
  [ESTADOS.ADMISIBLE]: "Admisible",
  [ESTADOS.NO_ADMISIBLE]: "No admisible",
});

/** Estados en orden de flujo, para filtros y leyendas. */
export const LISTA_ESTADOS = Object.freeze([
  ESTADOS.BORRADOR,
  ESTADOS.ENVIADA,
  ESTADOS.EN_REVISION,
  ESTADOS.REQUIERE_SUBSANACION,
  ESTADOS.ADMISIBLE,
  ESTADOS.NO_ADMISIBLE,
]);

// El postulante puede editar y (re)enviar
export const EDITABLES = Object.freeze([ESTADOS.BORRADOR, ESTADOS.REQUIERE_SUBSANACION]);
// Pendientes de decisión del revisor
export const EN_EVALUACION = Object.freeze([ESTADOS.ENVIADA, ESTADOS.EN_REVISION]);
// Con dictamen de admisibilidad
export const RESUELTOS = Object.freeze([ESTADOS.ADMISIBLE, ESTADOS.NO_ADMISIBLE]);
// Entregadas por el postulante (ya no son borrador)
export const PRESENTADOS = Object.freeze([
  ESTADOS.ENVIADA,
  ESTADOS.EN_REVISION,
  ESTADOS.REQUIERE_SUBSANACION,
  ESTADOS.ADMISIBLE,
  ESTADOS.NO_ADMISIBLE,
]);

/** Acciones del revisor (valores de `accion` que acepta la API). */
export const ACCIONES = Object.freeze({
  INICIAR_REVISION: "iniciar_revision",
  DECLARAR_ADMISIBLE: "declarar_admisible",
  DECLARAR_NO_ADMISIBLE: "declarar_no_admisible",
  SOLICITAR_SUBSANACION: "solicitar_subsanacion",
});

export const etiquetaEstado = (estado) => ETIQUETAS_ESTADO[estado] || estado || "";

/**
 * Situation of a F-2.A / F-2.B as returned by the API. Forms have no state of
 * their own: it comes from their postulación (postulacion_estado) plus the
 * form's `completado` / `editable` flags.
 *   editable            -> borrador, or requiere_subsanacion if it was unlocked for corrections
 *   completado          -> enviada while not resolved, otherwise the verdict
 *   locked, incomplete  -> the postulación's state
 */
export const estadoFormulario = (form) => {
  if (!form) return null;
  if (form.editable) {
    return form.postulacion_estado === ESTADOS.REQUIERE_SUBSANACION
      ? ESTADOS.REQUIERE_SUBSANACION
      : ESTADOS.BORRADOR;
  }
  if (!form.completado) return form.postulacion_estado;
  return RESUELTOS.includes(form.postulacion_estado) ? form.postulacion_estado : ESTADOS.ENVIADA;
};
