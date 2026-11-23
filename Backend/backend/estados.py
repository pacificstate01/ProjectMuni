"""
Estados canónicos de una postulación y sus transiciones.

Única fuente de verdad: modelos, vistas, serializers, correos, reportes, el
comando programado y los tests importan desde aquí. Los formularios F-2.A y
F-2.B usan los mismos estados porque reflejan el estado de su postulación.

La evaluación es de ADMISIBILIDAD: "admisible" significa que la postulación
cumple los requisitos para ser evaluada, NO que la subvención esté aprobada.
El frontend replica estos valores en src/constants/estados.js.
"""

# --- Estados ---
BORRADOR = 'borrador'
ENVIADA = 'enviada'
EN_REVISION = 'en_revision'
REQUIERE_SUBSANACION = 'requiere_subsanacion'
ADMISIBLE = 'admisible'
NO_ADMISIBLE = 'no_admisible'

ESTADOS_POSTULACION = [
    (BORRADOR, 'Borrador'),
    (ENVIADA, 'Enviada'),
    (EN_REVISION, 'En revisión'),
    (REQUIERE_SUBSANACION, 'Requiere subsanación'),
    (ADMISIBLE, 'Admisible'),
    (NO_ADMISIBLE, 'No admisible'),
]
ETIQUETAS = dict(ESTADOS_POSTULACION)

# --- Agrupaciones usadas por las reglas de negocio ---
# El postulante puede editar sus formularios y (re)enviar la postulación
EDITABLES = frozenset({BORRADOR, REQUIERE_SUBSANACION})
# Pendientes de una decisión del revisor
EN_EVALUACION = frozenset({ENVIADA, EN_REVISION})
# Con dictamen de admisibilidad
RESUELTOS = frozenset({ADMISIBLE, NO_ADMISIBLE})
# Ya entregadas por el postulante (para reportes de formularios)
PRESENTADOS = frozenset({ENVIADA, EN_REVISION, REQUIERE_SUBSANACION, ADMISIBLE, NO_ADMISIBLE})

# --- Acciones y transiciones: acción -> (estados de origen, estado de destino) ---
ENVIAR = 'enviar'
INICIAR_REVISION = 'iniciar_revision'
DECLARAR_ADMISIBLE = 'declarar_admisible'
DECLARAR_NO_ADMISIBLE = 'declarar_no_admisible'
SOLICITAR_SUBSANACION = 'solicitar_subsanacion'
VENCER_SUBSANACION = 'vencer_subsanacion'

TRANSICIONES = {
    ENVIAR: (EDITABLES, ENVIADA),
    INICIAR_REVISION: (frozenset({ENVIADA}), EN_REVISION),
    DECLARAR_ADMISIBLE: (EN_EVALUACION, ADMISIBLE),
    DECLARAR_NO_ADMISIBLE: (EN_EVALUACION, NO_ADMISIBLE),
    SOLICITAR_SUBSANACION: (EN_EVALUACION, REQUIERE_SUBSANACION),
    VENCER_SUBSANACION: (frozenset({REQUIERE_SUBSANACION}), NO_ADMISIBLE),
}

# Acciones que registran un dictamen del revisor (evaluado_por / fecha_evaluacion / correo)
DICTAMENES = frozenset({DECLARAR_ADMISIBLE, DECLARAR_NO_ADMISIBLE})


def puede(accion, estado):
    """True si `accion` está permitida desde `estado`."""
    origen, _ = TRANSICIONES[accion]
    return estado in origen


def destino(accion):
    return TRANSICIONES[accion][1]
