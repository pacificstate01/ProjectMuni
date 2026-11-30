"""
Emails to applicants about their postulación.

They are sent after the database transaction commits, so a rolled-back action
never emails anyone, and a mail server failure never breaks the action.
"""
import logging

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from . import estados

logger = logging.getLogger(__name__)

FIRMA = "\n\nSubvenciones Municipales\nEste es un mensaje automático, por favor no responda a este correo."


def _destinatarios(postulacion):
    """The account email plus the institution email entered in Form 2A, if different."""
    emails = [postulacion.usuario.email]
    form2a = postulacion.formulario('form2a')
    correo_institucion = ((form2a.paso1_data or {}).get('correo') if form2a else '') or ''
    if correo_institucion.strip():
        emails.append(correo_institucion.strip())
    return list(dict.fromkeys(e.lower() for e in emails if e))


def _enviar(postulacion, asunto, cuerpo):
    destinatarios = _destinatarios(postulacion)
    folio = postulacion.codigo_folio or f"#{postulacion.id}"

    def send():
        try:
            send_mail(f"{asunto} - Postulación {folio}", cuerpo + FIRMA, None, destinatarios)
        except Exception:
            logger.exception(f"No se pudo enviar el correo '{asunto}' de la postulación {postulacion.id}")

    transaction.on_commit(send)


def _fecha(dt):
    return timezone.localtime(dt).strftime('%d-%m-%Y %H:%M') if dt else ''


def comprobante_envio(postulacion, es_reenvio=False):
    if es_reenvio:
        asunto = "Correcciones recibidas"
        intro = "Recibimos las correcciones de su postulación. Volverá a ser revisada por la municipalidad."
    else:
        asunto = "Comprobante de postulación"
        intro = "Su postulación fue recibida correctamente."
    _enviar(postulacion, asunto, (
        f"{intro}\n\n"
        f"Concurso: {postulacion.concurso.nombre}\n"
        f"Folio: {postulacion.codigo_folio}\n"
        f"Fecha de envío: {_fecha(postulacion.fecha_envio)}\n\n"
        f"Puede revisar el estado de su postulación en {settings.FRONTEND_URL}"
    ))


def subsanacion_solicitada(postulacion):
    lineas = []
    for form, pasos in (postulacion.observaciones_campos or {}).items():
        nombre_form = 'F-2.A' if form == 'form2a' else 'F-2.B'
        for paso, campos in pasos.items():
            for campo, detalle in campos.items():
                motivo = (detalle or {}).get('motivo') or 'incorrecto'
                lineas.append(f"- {nombre_form}, {paso.replace('paso', 'paso ')}, {campo.replace('_', ' ')}: {motivo}")
    campos = ("Campos a corregir:\n" + "\n".join(lineas) + "\n\n") if lineas else ""
    comentarios = f"Observaciones del revisor:\n{postulacion.comentarios_admin}\n\n" if postulacion.comentarios_admin else ""

    _enviar(postulacion, "Su postulación requiere correcciones", (
        f"La municipalidad revisó su postulación al concurso \"{postulacion.concurso.nombre}\" "
        f"y solicita correcciones.\n\n{campos}{comentarios}"
        f"Plazo para enviar las correcciones: hasta el {_fecha(postulacion.fecha_limite_subsanacion)}. "
        f"Si no las envía dentro del plazo, la postulación será declarada no admisible automáticamente.\n\n"
        f"Ingrese a {settings.FRONTEND_URL} para corregir su postulación."
    ))


def resultado(postulacion):
    if postulacion.estado == estados.ADMISIBLE:
        asunto = "Postulación admisible"
        cuerpo = (
            f"Su postulación al concurso \"{postulacion.concurso.nombre}\" fue declarada admisible: "
            f"cumple los requisitos de presentación y continúa en el proceso de evaluación.\n\n"
            f"Esta declaración no significa que la subvención haya sido aprobada ni asignada."
        )
    elif postulacion.vencida_por_plazo:
        asunto = "Postulación no admisible por plazo vencido"
        cuerpo = (
            f"Su postulación al concurso \"{postulacion.concurso.nombre}\" fue declarada no admisible "
            f"automáticamente por el sistema, porque no se enviaron las correcciones solicitadas dentro "
            f"del plazo de {postulacion.DIAS_LIMITE_SUBSANACION} días.\n\n"
            f"{postulacion.comentarios_admin}"
        )
    else:
        asunto = "Postulación no admisible"
        cuerpo = (
            f"Su postulación al concurso \"{postulacion.concurso.nombre}\" fue declarada no admisible.\n\n"
            f"Motivo:\n{postulacion.comentarios_admin}"
        )
    _enviar(postulacion, asunto, cuerpo + f"\n\nPuede ver el detalle en {settings.FRONTEND_URL}")


def anulada(postulacion):
    _enviar(postulacion, "Postulación anulada", (
        f"Su postulación al concurso \"{postulacion.concurso.nombre}\" fue anulada por la municipalidad.\n\n"
        f"Motivo:\n{postulacion.comentarios_admin}\n\n"
        f"Puede ver el detalle en {settings.FRONTEND_URL}"
    ))
