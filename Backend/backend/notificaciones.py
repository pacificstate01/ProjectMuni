"""
Emails to applicants about their postulación.

Each email is a row of the outbox (models.NotificacionCorreo), one per
recipient, written by encolar() inside cambiar_estado()'s transaction with the
subject and body already rendered. backend.correo sends the rows after the
commit and retries while the mail server is unavailable: the state change never
waits for the mail server and never loses its email, and a rolled-back change
leaves no email behind.

Every email names the new state ("Estado: ...") and links to the applicant's
page of the postulación.

    change                                  email (tipo)
    borrador -> enviada                     comprobante_envio
    requiere_subsanacion -> enviada         comprobante_reenvio
    en_revision -> requiere_subsanacion     subsanacion
    en_revision -> admisible                admisible
    en_revision -> no_admisible             no_admisible
    requiere_subsanacion -> no_admisible    no_admisible_plazo (the system: deadline passed)
    borrador / enviada -> anulada           anulada (only if it was ever sent)
    enviada -> en_revision                  none
"""
import logging

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from subvencion import etiquetas
from subvencion.reglas import correo_valido

from . import correo, estados
from .models import NotificacionCorreo as Correo

logger = logging.getLogger(__name__)

FIRMA = "\n\nSubvenciones Municipales\nEste es un mensaje automático, por favor no responda a este correo."


# --- Formatting ---

def _fecha(dt, segundos=False):
    if not dt:
        return ''
    return timezone.localtime(dt).strftime('%d-%m-%Y %H:%M:%S' if segundos else '%d-%m-%Y %H:%M')


def _rut(rut):
    """'76354771-K' -> '76.354.771-K'."""
    cuerpo, guion, dv = str(rut or '').partition('-')
    if not cuerpo.isdigit():
        return str(rut or '')
    return f'{int(cuerpo):,}'.replace(',', '.') + (f'-{dv}' if guion else '')


def _pesos(monto):
    return f'${monto:,}'.replace(',', '.')


def _dict(valor):
    """Malformed JSON (possible through the Django admin) must not break an email."""
    return valor if isinstance(valor, dict) else {}


def enlace(postulacion):
    """The applicant's page of the postulación: state, folio, comments and deadline."""
    return f'{settings.FRONTEND_URL}/postulacionmenu/{postulacion.concurso_id}'


def _ficha(p, etiqueta_estado, *extra):
    """The data block every email carries, starting with the new state."""
    lineas = [f'Estado: {etiqueta_estado}', f'Folio: {p.codigo_folio}', f'Concurso: {p.concurso.nombre}']
    if p.nombre_institucion:
        rut = f' (RUT {_rut(p.rut_institucion)})' if p.rut_institucion else ''
        lineas.append(f'Institución: {p.nombre_institucion}{rut}')
    if p.titulo_proyecto:
        lineas.append(f'Proyecto: {p.titulo_proyecto}')
    lineas.extend(linea for linea in extra if linea)
    return '\n'.join(lineas)


def _unir(*partes):
    return '\n\n'.join(parte for parte in partes if parte)


# --- Which email, and its text ---

def tipo_de_correo(p, historial, es_reenvio=False):
    """The email a state change sends (NotificacionCorreo.tipo), or None if it sends none."""
    nuevo = historial.estado_nuevo
    if nuevo == estados.ENVIADA:
        return Correo.COMPROBANTE_REENVIO if es_reenvio else Correo.COMPROBANTE_ENVIO
    if nuevo == estados.REQUIERE_SUBSANACION:
        return Correo.SUBSANACION
    if nuevo == estados.ADMISIBLE:
        return Correo.ADMISIBLE
    if nuevo == estados.NO_ADMISIBLE:
        if historial.origen == estados.ORIGEN_SISTEMA_VENCIMIENTO:
            return Correo.NO_ADMISIBLE_PLAZO
        return Correo.NO_ADMISIBLE
    if nuevo == estados.ANULADA and p.fecha_envio:
        return Correo.ANULADA  # a draft that was never sent gets no email
    return None


def _comprobante(p, tipo, historial, comprobante):
    reenvio = tipo == Correo.COMPROBANTE_REENVIO
    if reenvio:
        asunto = 'Comprobante de reenvío'
        intro = 'Recibimos las correcciones de su postulación.\nEste correo es su comprobante de reenvío.'
        despues = ('La municipalidad revisará nuevamente la admisibilidad de su postulación. Le avisaremos '
                   'por este medio cuando haya un resultado o si se requiere una nueva subsanación.')
    else:
        asunto = 'Comprobante de envío'
        intro = 'Su postulación fue enviada correctamente.\nEste correo es su comprobante de envío.'
        despues = ('La municipalidad revisará la admisibilidad de su postulación. Le avisaremos por este '
                   'medio si se requiere una subsanación y cuando haya un resultado.')

    extra = []
    if p.monto_solicitado is not None:
        extra.append(f'Monto solicitado: {_pesos(p.monto_solicitado)}')
    if comprobante is not None:
        extra.append(f'Envío N°: {comprobante.numero_envio}')
    extra.append(f'Fecha y hora de {"reenvío" if reenvio else "envío"}: '
                 f'{_fecha(p.fecha_envio, segundos=True)} (hora de Chile)')
    if reenvio:
        primero = (p.historial.filter(estado_nuevo=estados.ENVIADA).exclude(pk=historial.pk)
                   .order_by('fecha', 'id').first())
        if primero is not None:
            extra.append(f'Fecha del primer envío: {_fecha(primero.fecha, segundos=True)}')
    if comprobante is not None:
        n = len(comprobante.datos.get('archivos') or [])
        extra.append(f'Documentos adjuntos: {n} {"archivo" if n == 1 else "archivos"}')
        extra.append(f'Código de verificación: {comprobante.codigo}')

    etiqueta = f'{estados.ETIQUETAS[estados.ENVIADA]} (pendiente de revisión de admisibilidad)'
    return asunto, _unir(intro, _ficha(p, etiqueta, *extra), despues,
                         f'Vea el estado de su postulación en: {enlace(p)}')


def _campos_a_corregir(p):
    lineas = []
    for form_key, pasos in _dict(p.observaciones_campos).items():
        nombre_form = etiquetas.NOMBRES_FORMULARIOS.get(form_key, form_key)
        for paso, campos in _dict(pasos).items():
            for campo, detalle in _dict(campos).items():
                motivo = detalle.get('motivo') if isinstance(detalle, dict) else detalle
                motivo = str(motivo or '').strip() or 'debe corregirse'
                lineas.append(f'- {nombre_form}, {etiquetas.titulo_paso(form_key, paso)}, '
                              f'{etiquetas.etiqueta_campo(form_key, paso, campo)}: {motivo}')
    return lineas


def _subsanacion(p):
    plazo = p.fecha_limite_subsanacion
    lineas = _campos_a_corregir(p)
    return 'Su postulación requiere subsanación', _unir(
        f'La municipalidad revisó su postulación al concurso "{p.concurso.nombre}" y solicita que corrija '
        f'algunos datos antes de decidir su admisibilidad (subsanación).',
        _ficha(p, estados.ETIQUETAS[estados.REQUIERE_SUBSANACION],
               f'Plazo para enviar las correcciones: hasta el {_fecha(plazo)} (hora de Chile)' if plazo else ''),
        ('Campos a corregir:\n' + '\n'.join(lineas)) if lineas else '',
        f'Observaciones del revisor:\n{p.comentarios_admin}' if p.comentarios_admin else '',
        'Solo podrá modificar los campos indicados. Si no envía las correcciones dentro del plazo, la '
        'postulación será declarada no admisible automáticamente.',
        f'Corrija y reenvíe su postulación en: {enlace(p)}',
    )


def _resultado(p, tipo):
    nombre = p.concurso.nombre
    decision = f'Fecha de la decisión: {_fecha(p.fecha_evaluacion)}' if p.fecha_evaluacion else ''
    if tipo == Correo.ADMISIBLE:
        return 'Postulación admisible', _unir(
            f'Su postulación al concurso "{nombre}" fue declarada admisible: cumple los requisitos de '
            f'presentación y continúa en el proceso de evaluación.',
            _ficha(p, estados.ETIQUETAS[estados.ADMISIBLE], decision),
            'Esta declaración no significa que la subvención haya sido aprobada ni asignada.',
            f'Vea el detalle en: {enlace(p)}',
        )
    if tipo == Correo.NO_ADMISIBLE_PLAZO:
        return 'Postulación no admisible por plazo vencido', _unir(
            f'Su postulación al concurso "{nombre}" fue declarada no admisible automáticamente por el sistema, '
            f'porque no se enviaron las correcciones solicitadas dentro del plazo de '
            f'{p.DIAS_LIMITE_SUBSANACION} días.',
            _ficha(p, p.ETIQUETA_VENCIDA, decision),
            p.comentarios_admin,
            f'Vea el detalle en: {enlace(p)}',
        )
    return 'Postulación no admisible', _unir(
        f'Su postulación al concurso "{nombre}" fue declarada no admisible.',
        _ficha(p, estados.ETIQUETAS[estados.NO_ADMISIBLE], decision),
        f'Motivo:\n{p.comentarios_admin}' if p.comentarios_admin else '',
        f'Vea el detalle en: {enlace(p)}',
    )


def _anulada(p):
    return 'Postulación anulada', _unir(
        f'Su postulación al concurso "{p.concurso.nombre}" fue anulada por la municipalidad.',
        _ficha(p, estados.ETIQUETAS[estados.ANULADA]),
        f'Motivo:\n{p.comentarios_admin}' if p.comentarios_admin else '',
        f'Vea el detalle en: {enlace(p)}',
    )


def construir(p, historial, es_reenvio=False, comprobante=None):
    """(tipo, asunto, cuerpo) of the email for the state change `historial`, or None if it sends none."""
    tipo = tipo_de_correo(p, historial, es_reenvio)
    if tipo is None:
        return None
    if tipo in (Correo.COMPROBANTE_ENVIO, Correo.COMPROBANTE_REENVIO):
        asunto, cuerpo = _comprobante(p, tipo, historial, comprobante)
    elif tipo == Correo.SUBSANACION:
        asunto, cuerpo = _subsanacion(p)
    elif tipo == Correo.ANULADA:
        asunto, cuerpo = _anulada(p)
    else:
        asunto, cuerpo = _resultado(p, tipo)
    return tipo, f'{asunto} - Postulación {p.codigo_folio or f"#{p.pk}"}', cuerpo + FIRMA


def destinatarios(p):
    """
    [(email, es_cuenta)]: the registered account email first (it receives every
    email, so the comprobante never depends on what was typed in a form), then
    the institution email of F-2.A paso 1 if it's another valid address. Each
    one gets its own message: a bad institution address can't block the other.
    """
    cuenta = str(p.usuario.email or '').strip().lower()
    lista = [(cuenta, True)] if cuenta else []
    form2a = p.formulario('form2a')
    paso1 = _dict(form2a.paso1_data) if form2a is not None else {}
    institucion = str(paso1.get('correo') or '').strip().lower()
    if institucion and institucion != cuenta:
        if correo_valido(institucion):
            lista.append((institucion, False))
        else:
            logger.warning(f'Postulación {p.pk}: el correo de la institución del F-2.A no es una dirección válida; '
                           f'solo se avisa al correo de la cuenta.')
    return lista


# --- Queueing ---

def encolar(p, historial, es_reenvio=False, comprobante=None):
    """
    Writes the email for the state change `historial`, one row per recipient,
    and schedules its delivery after the commit. Called by cambiar_estado()
    inside its transaction.

    Building the email runs in a savepoint: if it fails (a bug, malformed data)
    the error is logged and a "fallido" row records it, but the state change is
    saved anyway. Returns the rows queued.
    """
    try:
        with transaction.atomic():
            mensaje = construir(p, historial, es_reenvio, comprobante)
            if mensaje is None:
                return []
            tipo, asunto, cuerpo = mensaje
            filas = [
                Correo.objects.create(postulacion=p, historial=historial, tipo=tipo, destinatario=email,
                                      es_cuenta=es_cuenta, asunto=asunto, cuerpo=cuerpo)
                for email, es_cuenta in destinatarios(p)
            ]
    except Exception as error:
        logger.exception(f'No se pudo preparar el correo de la postulación {p.pk} '
                         f'({historial.estado_anterior} -> {historial.estado_nuevo})')
        _registrar_falla(p, historial, es_reenvio, error)
        return []
    if not filas:
        logger.warning(f'Postulación {p.pk}: el correo "{asunto}" no tiene destinatarios.')
    correo.programar_entrega([fila.pk for fila in filas])
    return filas


def _registrar_falla(p, historial, es_reenvio, error):
    """A fallido row for the account address, so the failure shows in `manage.py enviar_correos --listar`."""
    try:
        with transaction.atomic():
            tipo = tipo_de_correo(p, historial, es_reenvio)
            if tipo is None:
                return
            Correo.objects.create(
                postulacion=p, historial=historial, tipo=tipo, es_cuenta=True,
                destinatario=str(p.usuario.email or '').strip().lower(),
                asunto=f'(no se pudo preparar el correo) - Postulación {p.codigo_folio or f"#{p.pk}"}',
                cuerpo='', estado_envio=Correo.FALLIDO,
                ultimo_error=f'Error al preparar el correo: {type(error).__name__}: {error}'[:2000],
            )
    except Exception:
        logger.exception(f'Tampoco se pudo registrar la falla del correo de la postulación {p.pk}')
