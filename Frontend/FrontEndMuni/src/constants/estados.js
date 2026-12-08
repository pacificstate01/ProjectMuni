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
  ANULADA: "anulada",
});

export const ETIQUETAS_ESTADO = Object.freeze({
  [ESTADOS.BORRADOR]: "Borrador",
  [ESTADOS.ENVIADA]: "Enviada",
  [ESTADOS.EN_REVISION]: "En revisión",
  [ESTADOS.REQUIERE_SUBSANACION]: "Requiere subsanación",
  [ESTADOS.ADMISIBLE]: "Admisible",
  [ESTADOS.NO_ADMISIBLE]: "No admisible",
  [ESTADOS.ANULADA]: "Anulada",
});

// No admisible porque venció el plazo de subsanación: lo declaró el sistema, no un revisor.
export const ETIQUETA_VENCIDA = "No admisible por plazo vencido";

/** Etiqueta del estado de una postulación (dice cuándo la rechazó el sistema por plazo). */
export const etiquetaPostulacion = (p) =>
  p?.vencida_por_plazo ? ETIQUETA_VENCIDA : ETIQUETAS_ESTADO[p?.estado] || p?.estado;

/** Estados en orden de flujo, para filtros y leyendas. */
export const LISTA_ESTADOS = Object.freeze([
  ESTADOS.BORRADOR,
  ESTADOS.ENVIADA,
  ESTADOS.EN_REVISION,
  ESTADOS.REQUIERE_SUBSANACION,
  ESTADOS.ADMISIBLE,
  ESTADOS.NO_ADMISIBLE,
  ESTADOS.ANULADA,
]);

/** Borrador sin ningún formulario guardado: para el postulante todavía no existe. */
export const esBorradorSinGuardar = (p) =>
  p.estado === ESTADOS.BORRADOR && !p.form2a_id && !p.form2b_id;

// El postulante puede editar y (re)enviar
export const EDITABLES = Object.freeze([ESTADOS.BORRADOR, ESTADOS.REQUIERE_SUBSANACION]);
// Pendientes de decisión del revisor
export const EN_EVALUACION = Object.freeze([ESTADOS.ENVIADA, ESTADOS.EN_REVISION]);
// Con dictamen de admisibilidad
export const RESUELTOS = Object.freeze([ESTADOS.ADMISIBLE, ESTADOS.NO_ADMISIBLE]);
// Sin salida en la máquina de estados
export const FINALES = Object.freeze([ESTADOS.ADMISIBLE, ESTADOS.NO_ADMISIBLE, ESTADOS.ANULADA]);
// Un Inspector-Jefe puede anular (con motivo) desde estos estados
// Not in requiere_subsanación: the applicant is correcting it and the review must end in a decision
export const ANULABLES = Object.freeze([ESTADOS.BORRADOR, ESTADOS.ENVIADA]);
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

// Inspector-Jefe only (the API checks it too). Asks for the mandatory reason.
export const anularConMotivo = async (Swal, adminAPI, postulacionId) => {
  const { value: motivo, isConfirmed } = await Swal.fire({
    title: "¿Anular postulación?",
    text: "La anulación es definitiva. Indique el motivo; quedará en el historial y se informará al postulante.",
    input: "textarea",
    inputPlaceholder: "Motivo de la anulación",
    showCancelButton: true,
    confirmButtonText: "Anular",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#4b5563",
    inputValidator: (value) => (!value || !value.trim() ? "Debe indicar el motivo." : undefined),
  });
  if (!isConfirmed) return false;
  try {
    await adminAPI.anularPostulacion(postulacionId, motivo.trim());
    await Swal.fire("Anulada", "La postulación fue anulada.", "success");
    return true;
  } catch (error) {
    Swal.fire({ title: "Error", text: error.response?.data?.error || "No se pudo anular la postulación.", icon: "error" });
    return false;
  }
};
