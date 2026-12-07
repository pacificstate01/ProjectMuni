"""
The ONLY code allowed to change Postulacion.estado.

cambiar_estado() validates the change against estados.TRANSICIONES (and the
role / reason some states require), locks the postulación row
(select_for_update) so two simultaneous decisions can't both win, updates the
fields tied to the new state and writes a HistorialEstado row. In the same
transaction it freezes the comprobante of an envío (backend.comprobantes) and
queues the applicant's emails (backend.notificaciones), which backend.correo
sends after the commit: the change and its emails are saved together, and the
change never waits for the mail server.
"""
import logging

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone

from . import comprobantes, estados, notificaciones
from .models import HistorialEstado, Postulacion

logger = logging.getLogger(__name__)

SISTEMA_EMAIL = 'sistema@sistema.invalid'


class ErrorDeDominio(Exception):
    """Base of the state machine errors; the API maps each one to its HTTP status."""
    http_status = 400


class PermisoInsuficiente(ErrorDeDominio):
    http_status = 403


class MotivoObligatorio(ErrorDeDominio):
    http_status = 400


class TransicionInvalida(ErrorDeDominio):
    """The requested change is not allowed from the postulación's current state."""
    http_status = 409

    def __init__(self, estado_actual, estado_nuevo):
        self.estado_actual = estado_actual
        self.estado_nuevo = estado_nuevo
        super().__init__(
            f'No se puede pasar una postulación de "{estados.ETIQUETAS.get(estado_actual, estado_actual)}" '
            f'a "{estados.ETIQUETAS.get(estado_nuevo, estado_nuevo)}".'
        )


def usuario_sistema():
    """
    Inactive technical user recorded as evaluado_por when the system closes a
    postulación without a known reviewer (the DB requires a verdict to have an
    evaluator). It can't log in. History rows still use usuario=None.
    """
    user, _ = get_user_model().objects.get_or_create(
        email=SISTEMA_EMAIL,
        defaults={'username': 'sistema', 'is_active': False, 'primer_nombre': 'Sistema', 'password': '!'},
    )
    return user


def es_inspector_jefe(usuario):
    return bool(usuario) and (usuario.is_superuser or getattr(usuario, 'can_create_admins', False))


def nombre_usuario(usuario):
    return (f'{usuario.primer_nombre or ""} {usuario.primer_apellido or ""}'.strip() or usuario.email) if usuario else ''


def _verificar_revisor_en_curso(p, usuario):
    """
    A review belongs to the reviewer who started it (who opened F-2.A or F-2.B):
    another reviewer can't decide on it, so nobody overwrites someone else's work.
    The Inspector Jefe (and superadmin) is never blocked.
    """
    if es_inspector_jefe(usuario):
        return
    duenio_id = p.revisor_en_curso_id
    if duenio_id and usuario is not None and duenio_id != usuario.pk:
        duenio = p.revisor_en_curso
        raise PermisoInsuficiente(
            f'Esta postulación la está revisando {nombre_usuario(duenio)}. '
            'Solo ese revisor o el Inspector Jefe pueden continuarla.')


def cambiar_estado(postulacion, nuevo_estado, usuario, motivo=None, origen=estados.ORIGEN_MANUAL,
                   observaciones=None, desbloquear=()):
    """
    Moves `postulacion` to `nuevo_estado` and returns the updated instance (the
    passed object is refreshed too). Raises TransicionInvalida if the state
    machine doesn't allow it, evaluated on the row as locked, not as loaded;
    PermisoInsuficiente / MotivoObligatorio for anulación.

    - observaciones / desbloquear: only for requiere_subsanacion (field-level
      observations and the form keys to unlock).
    - usuario: None for the system (scheduled command).
    """
    motivo = (motivo or '').strip()
    if nuevo_estado in estados.REQUIEREN_JEFE and not es_inspector_jefe(usuario):
        raise PermisoInsuficiente('Solo el Inspector Jefe puede anular una postulación.')
    if nuevo_estado in estados.REQUIEREN_MOTIVO and not motivo:
        raise MotivoObligatorio('Debe indicar el motivo de la anulación.')

    with transaction.atomic():
        p = Postulacion.objects.select_for_update().get(pk=postulacion.pk)
        anterior = p.estado
        if not estados.puede_pasar(anterior, nuevo_estado, origen):
            raise TransicionInvalida(anterior, nuevo_estado)
        if anterior == estados.EN_REVISION and origen == estados.ORIGEN_MANUAL:
            _verificar_revisor_en_curso(p, usuario)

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
                # The system's reason first; then what the reviewer had asked to correct
                pedido = (p.comentarios_admin or '').strip()
                p.comentarios_admin = f'{motivo}\n\nCorrecciones que se habían pedido:\n{pedido}' if pedido else motivo
                # The verdict keeps the reviewer who asked for the corrections
                p.fecha_evaluacion = ahora
                p.evaluado_por = p.evaluado_por or usuario_sistema()
            else:
                p.evaluado_por = usuario
                p.fecha_evaluacion = ahora
                if motivo:
                    p.comentarios_admin = motivo
        elif nuevo_estado == estados.ANULADA:
            p.comentarios_admin = motivo

        if nuevo_estado == estados.ENVIADA:
            _guardar_con_folio(p)
        else:
            p.save()

        historial = HistorialEstado.objects.create(
            postulacion=p, estado_anterior=anterior, estado_nuevo=nuevo_estado,
            usuario=usuario, fecha=ahora, motivo=motivo, origen=origen,
        )
        comprobante = _crear_comprobante(p, historial, es_reenvio) if nuevo_estado == estados.ENVIADA else None
        # Rows of the email outbox, saved with the change; sent after the commit
        notificaciones.encolar(p, historial, es_reenvio, comprobante)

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


def _crear_comprobante(postulacion, historial, es_reenvio):
    """
    Freezes what was sent (backend.comprobantes). It runs in a savepoint: if it
    fails, the error is logged and the envío is saved anyway, only without a
    verification code in its email.
    """
    try:
        with transaction.atomic():
            return comprobantes.crear(postulacion, historial, es_reenvio)
    except Exception:
        logger.exception(f'No se pudo crear el comprobante del envío de la postulación {postulacion.id}')
        return None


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
