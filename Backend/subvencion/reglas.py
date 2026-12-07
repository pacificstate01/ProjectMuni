"""
Business rules checked on the server when a Form 2A is submitted, mirroring
the frontend validation (utils/formValidators.js) so they can't be skipped by
calling the API directly.
"""
import re
from datetime import date, timedelta

from django.core.exceptions import ValidationError
from django.core.validators import validate_email

from users.serializers import _validate_rut_dv

CERTIFICADO_MAX_DIAS = 180
DOCUMENTOS_OBLIGATORIOS = [1, 2, 3, 4, 5, 8, 13, 14]
# Bodies that grant the legal personality (F-2.A paso 1, 2.1). Same list as the
# frontend's src/constants/entidadesDecreto.js. The schema still accepts "Otro"
# so saved drafts load, but a form can't be sent with it.
ENTIDADES_DECRETO = frozenset({
    'Municipalidad', 'Registro Civil', 'Ministerio de Justicia', 'IND', 'Conadi',
    'Ministerio de Economía', 'Dirección del Trabajo',
})
# Board members the F-2.A always asks for (the first three rows of its table)
CARGOS_DIRECTIVA = ('Presidente', 'Tesorero', 'Secretario')

# Banks accepted for the institution's account: those supervised by the CMF
# (https://www.cmfchile.cl/portal/principal/623/w4-article-47003.html, checked
# 2026-11-29). Same list as the frontend's src/constants/bancos.js. The schema
# still accepts the old codes (SE Banco Security, now merged into BICE; CP
# Coopeuch; OT "Otro") so saved drafts load, but a form can't be sent with them.
BANCOS_CMF = frozenset({
    'BE', 'BC', 'BCI', 'BICE', 'BTG', 'CO', 'BF', 'BI', 'IT', 'BR', 'SA',
    'BOC', 'CCB', 'HSBC', 'JPM', 'SB', 'TA', 'TP',
})


def correo_valido(valor):
    """
    An address the mail server can be given: Django's own check, the one it
    applies before sending (a looser pattern let through e.g. "a,b@c.cl", which
    passed the form but could never be emailed).
    """
    try:
        validate_email(str(valor or '').strip())
    except ValidationError:
        return False
    return True


def rut_valido(rut):
    clean = re.sub(r'[^0-9kK-]', '', str(rut or ''))
    if '-' not in clean:
        return False
    cuerpo, dv = clean.rsplit('-', 1)
    return bool(cuerpo) and len(dv) == 1 and _validate_rut_dv(cuerpo, dv)


def celular(value):
    """
    The 8 digits after "+56 9" of a Chilean mobile, which is what is stored, or
    None if `value` isn't one. Accepts '12345678', '912345678', '56912345678'
    and '+56 9 1234 5678'. Only mobiles: landlines are not accepted.
    """
    digits = re.sub(r'[^0-9]', '', str(value or ''))
    if len(digits) == 11 and digits.startswith('569'):
        digits = digits[3:]
    elif len(digits) == 9 and digits.startswith('9'):
        digits = digits[1:]
    return digits if re.fullmatch(r'\d{8}', digits) else None


def telefono_valido(value):
    return celular(value) is not None


def normalizar_telefonos_form2a(data):
    """
    Leaves the F-2.A phones (institución, directiva, representante) as their 8
    digits, whatever format they were sent in. Values that aren't a mobile are
    left as they are, so validation reports them.
    """
    def normalizar(fila):
        if isinstance(fila, dict) and fila.get('telefono'):
            fila['telefono'] = celular(fila['telefono']) or fila['telefono']

    paso1 = data.get('paso1_data')
    normalizar(paso1)
    if isinstance(paso1, dict) and isinstance(paso1.get('directiva'), list):
        for miembro in paso1['directiva']:
            normalizar(miembro)
    normalizar(data.get('paso2_data'))
    return data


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
    if correo and not correo_valido(correo):
        errores.append('Paso 1: el correo electrónico no es válido.')
    if correo and correo != (paso1.get('correo_confirmacion') or '').strip():
        errores.append('Paso 1: los correos electrónicos no coinciden.')
    if paso1.get('entidad_decreto') and paso1['entidad_decreto'] not in ENTIDADES_DECRETO:
        errores.append('Paso 1: seleccione de la lista la entidad que otorgó la personalidad jurídica.')
    if paso1.get('banco') and paso1['banco'] not in BANCOS_CMF:
        errores.append('Paso 1: seleccione un banco de la lista (bancos fiscalizados por la CMF).')
    if paso1.get('telefono') and not telefono_valido(paso1['telefono']):
        errores.append('Paso 1: el teléfono de la institución no es válido (debe ser un celular: +56 9 y 8 dígitos).')
    directiva = paso1.get('directiva') if isinstance(paso1.get('directiva'), list) else []
    miembros = [m for m in directiva if isinstance(m, dict)]
    faltan = [
        cargo for cargo in CARGOS_DIRECTIVA
        if not any(str(m.get('cargo') or '').strip().lower() == cargo.lower()
                   and str(m.get('nombre') or '').strip() and str(m.get('cedula') or '').strip() for m in miembros)
    ]
    if faltan:
        errores.append(f'Paso 1: la directiva debe incluir Presidente, Tesorero y Secretario con nombre y cédula '
                       f'(falta: {", ".join(faltan)}).')
    if any(isinstance(m, dict) and m.get('telefono') and not telefono_valido(m['telefono']) for m in directiva):
        errores.append('Paso 1: hay un teléfono de la directiva que no es válido (debe ser un celular: +56 9 y 8 dígitos).')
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
    if paso2.get('telefono') and not telefono_valido(paso2['telefono']):
        errores.append('Paso 2: el teléfono del representante legal no es válido (debe ser un celular: +56 9 y 8 dígitos).')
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


# --- Form 2B (Paso 7) and the cross-form amount check ---

def _numero(value):
    """Whole CLP number: '.' is a thousands separator ('10.000' -> 10000)."""
    return _monto(value)


def total_presupuesto(paso7):
    """Total of the Form 2B budget, recomputed from quantity x unit price."""
    total = 0
    for categoria in (paso7 or {}).get('presupuesto') or []:
        for item in (categoria or {}).get('items') or []:
            total += _numero(item.get('cantidad')) * _numero(item.get('precioUnitario'))
    return total


def monto_solicitado(paso4):
    """'1. Monto Total solicitado' from Form 2A step 4."""
    return _monto((paso4 or {}).get('monto_total'))


def _cl(n):
    return f"${n:,}".replace(',', '.')


def error_coincidencia_montos(paso4_2a, paso7_2b):
    """Returns a message when the F-2.B budget total differs from the F-2.A requested amount."""
    monto = monto_solicitado(paso4_2a)
    total = total_presupuesto(paso7_2b)
    if monto <= 0:
        return 'Debe ingresar el monto total solicitado en el Formulario F-2.A (Paso 4).'
    if total != monto:
        return (f'El total del presupuesto del F-2.B, Paso 7 ({_cl(total)}) debe coincidir con el '
                f'monto total solicitado en el F-2.A, Paso 4 ({_cl(monto)}).')
    return None


def _tiene_archivos(paso7, prefijo, archivos_nuevos):
    if any(k.startswith(prefijo) for k in archivos_nuevos):
        return True
    return any(k.startswith(prefijo) and v for k, v in (paso7 or {}).items())


def errores_form2b(paso7, paso4_2a, archivos_nuevos=()):
    """Business rules for submitting Form 2B step 7. Returns a list of messages."""
    errores = []
    paso7 = paso7 or {}

    error_montos = error_coincidencia_montos(paso4_2a, paso7)
    if error_montos:
        errores.append(f'Paso 7: {error_montos}')

    incluye = paso7.get('incluyeServiciosHonorarios')
    if not isinstance(incluye, bool):
        errores.append('Paso 7: debe indicar si el proyecto contempla gasto en prestación de servicios (a honorarios).')
    elif incluye:
        for clave, nombre in (('justificacionServicios', 'servicios'), ('justificacionRemuneraciones', 'remuneraciones')):
            seccion = paso7.get(clave) if isinstance(paso7.get(clave), dict) else {}
            if not str(seccion.get('descripcion') or '').strip():
                errores.append(f'Paso 7: falta la descripción de los gastos en {nombre}.')
        if not _tiene_archivos(paso7, 'servicios_file', archivos_nuevos):
            errores.append('Paso 7: debe adjuntar al menos 1 archivo de respaldo para servicios a honorarios.')
        if not _tiene_archivos(paso7, 'remuneraciones_file', archivos_nuevos):
            errores.append('Paso 7: debe adjuntar al menos 1 archivo de respaldo para remuneraciones.')
    return errores
