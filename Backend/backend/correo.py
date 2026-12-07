"""
Delivery of the email outbox (models.NotificacionCorreo).

- programar_entrega(ids): after the commit, sends those rows right away when
  settings.CORREO_ENVIO_INMEDIATO is on (local development, tests). In Docker
  it's off and the scheduler sends them (`manage.py tareas_programadas`, every
  CORREO_INTERVALO_SEGUNDOS), so no web request waits for the mail server.
- entregar(): sends the rows that are due. Each one is claimed with a
  conditional UPDATE that only one process can win, plus a lease
  (bloqueado_hasta): two senders never send the same row at the same time, no
  database transaction stays open while talking to the mail server, and if a
  sender dies mid-send another one retries the row when the lease expires.
  Delivery is therefore at-least-once: a crash just after the server accepted
  a message, before it was marked, sends it again with the same Message-ID, so
  mail clients can group the duplicate.

Errors:
- permanent: the recipient can't receive mail -> "fallido" at once (the other
  recipient's row is independent). The address is invalid, or the server refused
  it with a 5xx whose enhanced code is about the address or the mailbox (5.1.x;
  5.2.x except 5.2.2 "mailbox full"), or with no enhanced code at all;
- temporary: anything else (server down, timeout, 4xx, wrong password, a daily
  quota like Gmail's 5.4.5, a policy block...) -> "pendiente" again, retried
  after 1, 3, 9, 27... minutes (at most 24 h apart), and "fallido" after
  CORREO_MAX_INTENTOS attempts (about 2.8 days with 10). When the error would
  repeat for every message (the server can't be reached, or it refused the
  message for a reason other than its recipient), the rest of the batch waits
  for the next pass instead of failing one by one.
Unsent rows that nobody tried to send for CORREO_ANTIGUEDAD_MAXIMA_DIAS days are
discarded ("descartado"): e.g. pending emails that come back with an old backup,
or that waited while the scheduler was stopped.
"""
import logging
import re
import smtplib
from datetime import timedelta
from email.utils import parseaddr

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import EmailMessage, get_connection
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import F, Q, TextField, Value
from django.db.models.functions import Concat
from django.utils import timezone

from .models import NotificacionCorreo as Correo

logger = logging.getLogger(__name__)

LEASE = timedelta(minutes=5)          # longer than any send (EMAIL_TIMEOUT is per step)
ESPERA_INICIAL = timedelta(minutes=1)
ESPERA_MAXIMA = timedelta(hours=24)
FACTOR_ESPERA = 3
LOTE = 50                             # rows per pass


class DireccionInvalida(Exception):
    """The recipient isn't an address a mail server can be given: retrying won't help."""


def espera(intentos):
    """Wait before the next attempt after `intentos` failed ones: 1, 3, 9, 27... minutes, at most 24 h."""
    return min(ESPERA_INICIAL * FACTOR_ESPERA ** max(intentos - 1, 0), ESPERA_MAXIMA)


def _por_enviar(ahora):
    """Due rows: pending whose time came, or claimed by a sender whose lease expired."""
    return Q(estado_envio=Correo.PENDIENTE, proximo_intento__lte=ahora) | Q(
        estado_envio=Correo.ENVIANDO, bloqueado_hasta__lt=ahora)


def programar_entrega(ids):
    """Sends `ids` right after the current transaction commits, if CORREO_ENVIO_INMEDIATO."""
    if ids and settings.CORREO_ENVIO_INMEDIATO:
        ids = list(ids)
        # robust: a failure here is logged and never reaches the request that changed the state
        transaction.on_commit(lambda: entregar(ids=ids), robust=True)


def descartar_antiguos(ahora=None):
    """
    Marks as descartado the unsent rows created more than CORREO_ANTIGUEDAD_MAXIMA_DIAS
    days ago whose attempt is also overdue by that long (nobody could send them:
    an old backup was restored, or the scheduler was down). A row re-queued by
    hand is due now, so it isn't discarded. Returns how many.
    """
    ahora = ahora or timezone.now()
    dias = settings.CORREO_ANTIGUEDAD_MAXIMA_DIAS
    limite = ahora - timedelta(days=dias)
    descartados = Correo.objects.filter(
        estado_envio__in=[Correo.PENDIENTE, Correo.ENVIANDO], creado__lt=limite, proximo_intento__lt=limite,
    ).update(
        estado_envio=Correo.DESCARTADO, bloqueado_hasta=None,
        ultimo_error=Concat(Value(f'Descartado: llevaba más de {dias} días sin enviarse. Último error: '),
                            F('ultimo_error'), output_field=TextField()),
    )
    if descartados:
        logger.warning(f'{descartados} correos descartados por antigüedad (más de {dias} días sin enviarse)')
    return descartados


def entregar(ids=None, limite=LOTE):
    """
    One delivery pass over the due rows (only `ids`, if given). Returns a summary:
    {'enviados', 'reintentar', 'fallidos', 'descartados'}.
    """
    ahora = timezone.now()
    resumen = {'enviados': 0, 'reintentar': 0, 'fallidos': 0, 'descartados': 0}
    if ids is None:
        resumen['descartados'] = descartar_antiguos(ahora)
    candidatos = Correo.objects.filter(_por_enviar(ahora))
    if ids is not None:
        candidatos = candidatos.filter(pk__in=ids)
    candidatos = list(candidatos.order_by('proximo_intento', 'id').values_list('pk', flat=True)[:limite])
    if not candidatos:
        return resumen

    conexion = get_connection()  # one connection for the whole pass
    try:
        for pk in candidatos:
            fila = _reclamar(pk)
            if fila is None:
                continue  # another sender took it
            try:
                _enviar(fila, conexion)
            except Exception as error:
                _cerrar(conexion)  # the next message opens a clean connection
                resultado = _registrar_error(fila, error)
                resumen[resultado] += 1
                if falla_del_servidor(error):
                    break  # the rest would fail the same way: they wait for the next pass
            else:
                _registrar_envio(fila)
                resumen['enviados'] += 1
    finally:
        _cerrar(conexion)
    return resumen


def _reclamar(pk):
    """Claims the row for this sender (only one process can win), or None."""
    ahora = timezone.now()
    tomadas = Correo.objects.filter(_por_enviar(ahora), pk=pk).update(
        estado_envio=Correo.ENVIANDO, bloqueado_hasta=ahora + LEASE, intentos=F('intentos') + 1,
    )
    return Correo.objects.get(pk=pk) if tomadas else None


def message_id(fila):
    """Stable per row: a resent duplicate carries the same Message-ID."""
    dominio = parseaddr(settings.DEFAULT_FROM_EMAIL)[1].rpartition('@')[2] or 'localhost'
    return f'<correo-{fila.pk}.{fila.creado:%Y%m%d%H%M%S}@{dominio}>'


def _enviar(fila, conexion):
    try:
        validate_email(fila.destinatario)
    except ValidationError:
        raise DireccionInvalida(f'"{fila.destinatario}" no es una dirección de correo válida')
    mensaje = EmailMessage(
        subject=fila.asunto, body=fila.cuerpo, to=[fila.destinatario], connection=conexion,
        headers={'Message-ID': message_id(fila), 'Auto-Submitted': 'auto-generated'},
    )
    if mensaje.send() != 1:
        raise RuntimeError('El servidor de correo no confirmó el envío')


def _registrar_envio(fila):
    Correo.objects.filter(pk=fila.pk, estado_envio=Correo.ENVIANDO).update(
        estado_envio=Correo.ENVIADO, enviado_en=timezone.now(), bloqueado_hasta=None, ultimo_error='',
    )
    logger.info(f'Correo {fila.pk} enviado ({fila.tipo}, postulación {fila.postulacion_id})')


# RFC 3463 enhanced status code at the start of a server reply: "5.1.1 User unknown"
_CODIGO_EXTENDIDO = re.compile(r'\s*[245]\.(\d{1,3})\.(\d{1,3})\b')


def _rechazo_definitivo(codigo, respuesta):
    """
    A 5xx reply saying this recipient can't receive mail: its enhanced code is about
    the address (X.1.x) or the mailbox (X.2.x, except X.2.2 "mailbox full"), or it
    has none. Other 5xx replies are about the sender or the server, like Gmail's
    daily quota (5.4.5) or a policy block (5.7.x): they clear up or get fixed.
    """
    if not 500 <= codigo < 600:
        return False
    if isinstance(respuesta, bytes):
        respuesta = respuesta.decode('utf-8', 'replace')
    extendido = _CODIGO_EXTENDIDO.match(str(respuesta or ''))
    if extendido is None:
        return True
    tema, detalle = (int(parte) for parte in extendido.groups())
    return tema == 1 or (tema == 2 and detalle != 2)


def es_permanente(error):
    """True if retrying can't help: an invalid address, or a refusal saying the recipient can't receive mail."""
    if isinstance(error, DireccionInvalida):
        return True
    if isinstance(error, smtplib.SMTPRecipientsRefused):
        respuestas = list(error.recipients.values())
        return bool(respuestas) and all(_rechazo_definitivo(codigo, texto) for codigo, texto in respuestas)
    if isinstance(error, smtplib.SMTPDataError):
        return _rechazo_definitivo(error.smtp_code, error.smtp_error)
    # Everything else (connection, timeout, 4xx, quota, authentication, sender refused) may be
    # temporary or a configuration problem staff can fix: it's retried
    return False


def falla_del_servidor(error):
    """
    Errors that would repeat for every message of the pass: the server is down,
    unreachable or rejects this client, or it refused the message itself for a
    reason other than its recipient (a daily quota, a policy block).
    """
    if isinstance(error, smtplib.SMTPDataError):
        return not es_permanente(error)
    if isinstance(error, (smtplib.SMTPRecipientsRefused, DireccionInvalida)):
        return False  # about this recipient only
    return isinstance(error, OSError)  # socket errors, timeouts and every other smtplib error


def _registrar_error(fila, error):
    texto = f'{type(error).__name__}: {error}'[:2000]
    if es_permanente(error) or fila.intentos >= settings.CORREO_MAX_INTENTOS:
        Correo.objects.filter(pk=fila.pk, estado_envio=Correo.ENVIANDO).update(
            estado_envio=Correo.FALLIDO, bloqueado_hasta=None, ultimo_error=texto,
        )
        logger.error(f'Correo {fila.pk} fallido tras {fila.intentos} intento(s) '
                     f'({fila.tipo}, postulación {fila.postulacion_id}): {texto}')
        return 'fallidos'
    proximo = timezone.now() + espera(fila.intentos)
    Correo.objects.filter(pk=fila.pk, estado_envio=Correo.ENVIANDO).update(
        estado_envio=Correo.PENDIENTE, bloqueado_hasta=None, proximo_intento=proximo, ultimo_error=texto,
    )
    logger.warning(f'Correo {fila.pk} no se pudo enviar (intento {fila.intentos}); se reintenta a las '
                   f'{timezone.localtime(proximo):%H:%M}: {texto}')
    return 'reintentar'


def _cerrar(conexion):
    try:
        conexion.close()
    except Exception:
        pass


def reencolar(ids):
    """
    Puts rows back in the queue, due now, with their attempts reset: a failed or
    discarded email, or a sent one that must go out again. Rows being sent right
    now and rows whose email couldn't even be built (empty body) are skipped.
    Returns how many were queued.
    """
    return Correo.objects.filter(pk__in=ids).exclude(estado_envio=Correo.ENVIANDO).exclude(cuerpo='').update(
        estado_envio=Correo.PENDIENTE, intentos=0, proximo_intento=timezone.now(), bloqueado_hasta=None,
    )
