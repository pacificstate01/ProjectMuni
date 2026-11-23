"""
The ONLY code allowed to change Postulacion.estado.

cambiar_estado() validates the change against estados.TRANSICIONES, locks the
postulación row (select_for_update) so two simultaneous decisions can't both
win, updates the fields tied to the new state, writes a HistorialEstado row and
schedules the applicant's email after the transaction commits.
"""
import logging

from django.db import IntegrityError, transaction
from django.utils import timezone

from . import estados, notificaciones
from .models import HistorialEstado, Postulacion

logger = logging.getLogger(__name__)


class TransicionInvalida(Exception):
    """The requested change is not allowed from the postulación's current state."""

    def __init__(self, estado_actual, estado_nuevo):
        self.estado_actual = estado_actual
        self.estado_nuevo = estado_nuevo
        super().__init__(
            f'No se puede pasar una postulación de "{estados.ETIQUETAS.get(estado_actual, estado_actual)}" '
            f'a "{estados.ETIQUETAS.get(estado_nuevo, estado_nuevo)}".'
        )


def cambiar_estado(postulacion, nuevo_estado, usuario, motivo=None, origen=estados.ORIGEN_MANUAL,
                   observaciones=None, desbloquear=()):
    """
    Moves `postulacion` to `nuevo_estado` and returns the updated instance (the
    passed object is refreshed too). Raises TransicionInvalida if the state
    machine doesn't allow it, evaluated on the row as locked, not as loaded.

    - observaciones / desbloquear: only for requiere_subsanacion (field-level
      observations and the form keys to unlock).
    - usuario: None for the system (scheduled command).
    """
    motivo = (motivo or '').strip()
    with transaction.atomic():
        p = Postulacion.objects.select_for_update().get(pk=postulacion.pk)
        anterior = p.estado
        if not estados.puede_pasar(anterior, nuevo_estado, origen):
            raise TransicionInvalida(anterior, nuevo_estado)

        ahora = timezone.now()
        es_reenvio = anterior == estados.REQUIERE_SUBSANACION and nuevo_estado == estados.ENVIADA
        p.estado = nuevo_estado

        if nuevo_estado == estados.ENVIADA:
            p.fecha_envio = ahora
        elif nuevo_estado == estados.REQUIERE_SUBSANACION:
            p.fecha_subsanacion = ahora
            p.evaluado_por = usuario
            p.fecha_evaluacion = ahora
            p.comentarios_admin = motivo
            p.observaciones_campos = observaciones or {}
            # An unlocked form must be completed (sent) again before re-submitting
            for form_key in desbloquear:
                p.marcar_formulario(form_key, False)
        elif nuevo_estado in estados.RESUELTOS:
            if origen == estados.ORIGEN_SISTEMA_VENCIMIENTO:
                p.comentarios_admin = f'{p.comentarios_admin}\n{motivo}'.strip()
            else:
                p.evaluado_por = usuario
                p.fecha_evaluacion = ahora
                if motivo:
                    p.comentarios_admin = motivo

        if nuevo_estado == estados.ENVIADA:
            _guardar_con_folio(p)
        else:
            p.save()

        HistorialEstado.objects.create(
            postulacion=p, estado_anterior=anterior, estado_nuevo=nuevo_estado,
            usuario=usuario, fecha=ahora, motivo=motivo, origen=origen,
        )
        transaction.on_commit(lambda: _notificar(p, nuevo_estado, es_reenvio))

    logger.info(f'Postulacion {p.id}: {anterior} -> {nuevo_estado} ({origen}) por '
                f'{getattr(usuario, "email", "sistema")}')
    postulacion.refresh_from_db()
    return p


def registrar_creacion(postulacion, usuario):
    """First history row of a postulación created in borrador."""
    HistorialEstado.objects.create(
        postulacion=postulacion, estado_anterior='', estado_nuevo=postulacion.estado,
        usuario=usuario, motivo='Postulación iniciada', origen=estados.ORIGEN_SISTEMA,
    )


def _notificar(postulacion, nuevo_estado, es_reenvio):
    if nuevo_estado == estados.ENVIADA:
        notificaciones.comprobante_envio(postulacion, es_reenvio)
    elif nuevo_estado == estados.REQUIERE_SUBSANACION:
        notificaciones.subsanacion_solicitada(postulacion)
    elif nuevo_estado in estados.RESUELTOS:
        notificaciones.resultado(postulacion)


def _guardar_con_folio(postulacion, intentos=3):
    """
    Saves the postulación, assigning its folio the first time it's submitted
    (a re-submission keeps it). Two simultaneous submissions can compute the
    same folio; the unique constraint rejects one and it retries.
    """
    if postulacion.codigo_folio:
        postulacion.save()
        return
    for intento in range(intentos):
        postulacion.codigo_folio = Postulacion.generate_folio(postulacion.concurso)
        try:
            with transaction.atomic():
                postulacion.save()
            return
        except IntegrityError:
            postulacion.codigo_folio = None
            if intento == intentos - 1:
                raise
