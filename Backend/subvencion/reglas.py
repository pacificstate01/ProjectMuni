"""
Business rules checked on the server when a Form 2A is submitted, mirroring
the frontend validation (utils/formValidators.js) so they can't be skipped by
calling the API directly.
"""
import re
from datetime import date, timedelta

from users.serializers import _validate_rut_dv

EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
CERTIFICADO_MAX_DIAS = 180
DOCUMENTOS_OBLIGATORIOS = [1, 2, 3, 4, 5, 8, 13, 14]


def rut_valido(rut):
    clean = re.sub(r'[^0-9kK-]', '', str(rut or ''))
    if '-' not in clean:
        return False
    cuerpo, dv = clean.rsplit('-', 1)
    return bool(cuerpo) and len(dv) == 1 and _validate_rut_dv(cuerpo, dv)


def _monto(value):
    digits = re.sub(r'[^0-9]', '', str(value or ''))
    return int(digits) if digits else 0


def errores_form2a(data, archivos_nuevos=()):
    """
    `data` maps 'pasoN_data' to the submitted step data; `archivos_nuevos` are the
    upload field names sent in the same request. Returns a list of messages.
    """
    errores = []
    paso1 = data.get('paso1_data') or {}
    paso2 = data.get('paso2_data') or {}
    paso4 = data.get('paso4_data') or {}
    paso6 = data.get('paso6_data') or {}

    # Paso 1
    if paso1.get('rut') and not rut_valido(paso1['rut']):
        errores.append('Paso 1: el RUT de la institución no es válido.')
    correo = (paso1.get('correo') or '').strip()
    if correo and not EMAIL_RE.match(correo):
        errores.append('Paso 1: el correo electrónico no es válido.')
    if correo and correo != (paso1.get('correo_confirmacion') or '').strip():
        errores.append('Paso 1: los correos electrónicos no coinciden.')
    fecha = paso1.get('certificado_fecha')
    if fecha:
        try:
            if date.fromisoformat(str(fecha)[:10]) < date.today() - timedelta(days=CERTIFICADO_MAX_DIAS):
                errores.append(f'Paso 1: el certificado de vigencia no puede tener más de {CERTIFICADO_MAX_DIAS} días de antigüedad.')
        except ValueError:
            errores.append('Paso 1: la fecha del certificado de vigencia no es válida.')

    # Paso 2
    if paso2.get('rut') and not rut_valido(paso2['rut']):
        errores.append('Paso 2: el RUT del representante legal no es válido.')
    if (paso2.get('correo') or '').strip() != (paso2.get('correo_confirmacion') or '').strip():
        errores.append('Paso 2: los correos electrónicos no coinciden.')
    if not paso2.get('documento_representacion') and 'documento_representacion' not in archivos_nuevos:
        errores.append('Paso 2: falta el documento que acredita la representación.')

    # Paso 4: the cash program must add up to the requested amount
    programa = paso4.get('programa_caja')
    if isinstance(programa, dict):
        total_caja = sum(v for v in (_monto(x) for x in programa.values()) if v > 0)
        if total_caja != _monto(paso4.get('monto_total')):
            errores.append('Paso 4: el total del programa de caja debe coincidir con el monto total solicitado.')
    else:
        errores.append('Paso 4: falta el programa de caja.')

    # Paso 6: mandatory documents
    documentos = paso6.get('documentos') if isinstance(paso6.get('documentos'), dict) else {}
    faltantes = [
        f'doc{n}' for n in DOCUMENTOS_OBLIGATORIOS
        if not paso6.get(f'doc{n}') and not documentos.get(f'doc{n}') and f'doc{n}' not in archivos_nuevos
    ]
    if faltantes:
        errores.append(f'Paso 6: faltan documentos obligatorios ({", ".join(faltantes)}).')

    return errores
