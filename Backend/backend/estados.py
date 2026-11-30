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
ANULADA = 'anulada'

ESTADOS_POSTULACION = [
    (BORRADOR, 'Borrador'),
    (ENVIADA, 'Enviada'),
    (EN_REVISION, 'En revisión'),
    (REQUIERE_SUBSANACION, 'Requiere subsanación'),
    (ADMISIBLE, 'Admisible'),
    (NO_ADMISIBLE, 'No admisible'),
    (ANULADA, 'Anulada'),
]
ETIQUETAS = dict(ESTADOS_POSTULACION)

# --- Agrupaciones usadas por las reglas de negocio ---
# El postulante puede editar sus formularios y (re)enviar la postulación
EDITABLES = frozenset({BORRADOR, REQUIERE_SUBSANACION})
# Pendientes de una decisión del revisor
EN_EVALUACION = frozenset({ENVIADA, EN_REVISION})
# Con dictamen de admisibilidad
RESUELTOS = frozenset({ADMISIBLE, NO_ADMISIBLE})
# Pasaron por un envío del postulante (tienen fecha_envio y folio). Anulada no
# está: se puede anular un borrador que nunca se envió.
ENVIADOS = frozenset({ENVIADA, EN_REVISION, REQUIERE_SUBSANACION, ADMISIBLE, NO_ADMISIBLE})
# Sin salida en la máquina de estados
FINALES = frozenset({ADMISIBLE, NO_ADMISIBLE, ANULADA})
# Anular: solo Inspector-Jefe y con motivo obligatorio
# Not in requiere_subsanación: the applicant is correcting it and the review must end in a decision
ANULABLES = frozenset({BORRADOR, ENVIADA})
REQUIEREN_JEFE = frozenset({ANULADA})
REQUIEREN_MOTIVO = frozenset({ANULADA})

# --- Orígenes de un cambio de estado (HistorialEstado.origen) ---
ORIGEN_MANUAL = 'manual'                            # un revisor
ORIGEN_ENVIO = 'envio'                              # el postulante envía / reenvía
ORIGEN_SISTEMA_VENCIMIENTO = 'sistema_vencimiento'  # comando expire_subsanaciones
ORIGEN_SISTEMA = 'sistema'                          # creación y migraciones de datos
ORIGENES = [
    (ORIGEN_MANUAL, 'Manual (revisor)'),
    (ORIGEN_ENVIO, 'Envío del postulante'),
    (ORIGEN_SISTEMA_VENCIMIENTO, 'Sistema: vencimiento de subsanación'),
    (ORIGEN_SISTEMA, 'Sistema'),
]

# --- Máquina de estados: estado actual -> {estado destino: orígenes que pueden hacerlo} ---
# Admisible, No admisible y Anulada son finales. Única fuente de verdad: la usa
# backend/maquina_estados.cambiar_estado, el único código que cambia estados.
TRANSICIONES = {
    BORRADOR: {ENVIADA: {ORIGEN_ENVIO}, ANULADA: {ORIGEN_MANUAL}},
    ENVIADA: {EN_REVISION: {ORIGEN_MANUAL}, ANULADA: {ORIGEN_MANUAL}},
    EN_REVISION: {
        REQUIERE_SUBSANACION: {ORIGEN_MANUAL},
        ADMISIBLE: {ORIGEN_MANUAL},
        NO_ADMISIBLE: {ORIGEN_MANUAL},
    },
    REQUIERE_SUBSANACION: {
        ENVIADA: {ORIGEN_ENVIO},                        # reenvío con las correcciones
        NO_ADMISIBLE: {ORIGEN_SISTEMA_VENCIMIENTO},     # venció el plazo
    },
    ADMISIBLE: {},
    NO_ADMISIBLE: {},
    ANULADA: {},
}


def puede_pasar(estado_actual, estado_nuevo, origen):
    """True si la máquina de estados permite el cambio para ese origen."""
    return origen in TRANSICIONES.get(estado_actual, {}).get(estado_nuevo, set())


# --- Acciones de la API -> estado destino ---
ENVIAR = 'enviar'
INICIAR_REVISION = 'iniciar_revision'
DECLARAR_ADMISIBLE = 'declarar_admisible'
DECLARAR_NO_ADMISIBLE = 'declarar_no_admisible'
SOLICITAR_SUBSANACION = 'solicitar_subsanacion'
ANULAR = 'anular'

ACCIONES = {
    ENVIAR: ENVIADA,
    INICIAR_REVISION: EN_REVISION,
    DECLARAR_ADMISIBLE: ADMISIBLE,
    DECLARAR_NO_ADMISIBLE: NO_ADMISIBLE,
    SOLICITAR_SUBSANACION: REQUIERE_SUBSANACION,
    ANULAR: ANULADA,
}

# Acciones que registran un dictamen del revisor (evaluado_por / fecha_evaluacion / correo)
DICTAMENES = frozenset({DECLARAR_ADMISIBLE, DECLARAR_NO_ADMISIBLE})


def destino(accion):
    return ACCIONES[accion]
