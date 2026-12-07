"""
Comprobante de envío: the frozen record of what the applicant sent on each
envío, and its verification code.

crear() runs inside cambiar_estado()'s transaction when a postulación becomes
enviada, so the record exists if and only if the envío was saved. The code is
the SHA-256 of the record written as canonical JSON (sorted keys, no spaces),
shown in the email as its first 16 hex characters in groups: 4F2A-9C1B-77D0-E35A.

Staff check a comprobante someone presents with
`manage.py verificar_comprobante FOLIO CODIGO`: the code must belong to an envío
of that folio, the stored record must still produce its SHA-256, and the columns
shown next to it must still agree with it (nobody altered them in the database).
"""
import hashlib
import json
import re
from datetime import datetime

from subvencion import archivos

from . import estados

VERSION = 1
LARGO_CODIGO = 16  # hex characters of the SHA-256 printed on the comprobante (64 bits)


def huella(datos):
    """SHA-256 (hex) of the record as canonical JSON."""
    canonico = json.dumps(datos, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(canonico.encode('utf-8')).hexdigest()


def formatear_codigo(sha256):
    corto = (sha256 or '')[:LARGO_CODIGO].upper()
    return '-'.join(corto[i:i + 4] for i in range(0, len(corto), 4))


def normalizar_codigo(codigo):
    """'4f2a 9c1b-77D0.e35a' -> '4f2a9c1b77d0e35a' (only the hex digits, lower case)."""
    return re.sub(r'[^0-9a-f]', '', str(codigo or '').lower())


def _formularios(postulacion):
    formularios = {}
    for form_key in postulacion.FORM_KEYS:
        form = postulacion.formulario(form_key)
        if form is None:
            continue
        datos = {'schema_version': form.schema_version}
        for campo in form._meta.fields:
            if campo.name.endswith('_data'):
                datos[campo.name[:-len('_data')]] = getattr(form, campo.name) or {}
        formularios[form_key] = datos
    return formularios


def numero_de_envio(postulacion, es_reenvio):
    """
    Which envío this is: the first one is 1, each re-envío adds one. Counted from
    the history (rows that moved it to enviada, the current one included), so
    postulaciones sent before comprobantes existed get the right number too.
    """
    enviados = postulacion.historial.filter(estado_nuevo=estados.ENVIADA).count()
    return max(enviados, postulacion.comprobantes.count() + 1, 2 if es_reenvio else 1)


def datos_envio(postulacion, numero):
    """The record: only JSON types, so the stored copy hashes exactly like this one."""
    formularios = _formularios(postulacion)
    return {
        'version': VERSION,
        'folio': postulacion.codigo_folio,
        'postulacion_id': postulacion.pk,
        'numero_envio': numero,
        'fecha_envio': postulacion.fecha_envio.isoformat(),
        'concurso': {'id': postulacion.concurso_id, 'nombre': postulacion.concurso.nombre},
        'postulante': {'id': postulacion.usuario_id, 'correo': postulacion.usuario.email},
        'institucion': {'nombre': postulacion.nombre_institucion, 'rut': postulacion.rut_institucion},
        'titulo_proyecto': postulacion.titulo_proyecto,
        'monto_solicitado': postulacion.monto_solicitado,
        'formularios': formularios,
        'archivos': sorted(archivos.rutas_en(formularios)),
    }


def crear(postulacion, historial, es_reenvio=False):
    """Freezes the envío that `historial` records. Call it inside the state change's transaction."""
    from .models import ComprobanteEnvio
    numero = numero_de_envio(postulacion, es_reenvio)
    datos = datos_envio(postulacion, numero)
    return ComprobanteEnvio.objects.create(
        postulacion=postulacion, historial=historial, numero_envio=numero,
        fecha_envio=postulacion.fecha_envio, datos=datos, sha256=huella(datos),
    )


def integro(comprobante):
    """
    True if the stored record still produces the SHA-256 saved with it, and the
    columns shown next to it (postulación, envío N°, date) still say what the
    record says: editing either one in the database is detected.
    """
    datos = comprobante.datos if isinstance(comprobante.datos, dict) else {}
    try:
        misma_fecha = datetime.fromisoformat(datos.get('fecha_envio') or '') == comprobante.fecha_envio
    except (TypeError, ValueError):
        misma_fecha = False
    return (huella(comprobante.datos) == comprobante.sha256 and misma_fecha
            and datos.get('postulacion_id') == comprobante.postulacion_id
            and datos.get('numero_envio') == comprobante.numero_envio)


def buscar(folio, codigo):
    """The comprobante of `folio` whose verification code is `codigo`, or None."""
    from .models import ComprobanteEnvio
    codigo = normalizar_codigo(codigo)[:64]  # the printed 16 characters, or the whole SHA-256
    if len(codigo) < LARGO_CODIGO:
        return None
    for comprobante in ComprobanteEnvio.objects.filter(postulacion__codigo_folio__iexact=(folio or '').strip()):
        if comprobante.sha256.startswith(codigo):
            return comprobante
    return None
