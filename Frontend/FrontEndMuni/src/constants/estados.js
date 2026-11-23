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
