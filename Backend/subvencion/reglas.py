"""
Business rules checked on the server when a Form 2A is submitted, mirroring
the frontend validation (utils/formValidators.js) so they can't be skipped by
calling the API directly.
"""
import re
from datetime import date, timedelta

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.utils import timezone

from users.serializers import _validate_rut_dv

CERTIFICADO_MAX_DIAS = 180
# F-2.A paso 6, same lists as the frontend's constants/documentosForm2A.js. Always
# required: 1 RUT, 2 cédula, 3 domicilio, 14 certificado de vigencia, 4 Registro
# 19.862, 7 documento bancario, 8 estatutos. The statutes are asked of every
# organization on purpose, also of those the official form exempts (Ley 19.418, or
# statutes already filed in an earlier postulación): decided 2026-12-11, to keep it
# simple. doc5 (rendiciones) only when paso 5 says the organization took part in
# earlier programs. Optional: doc6 (constancia de publicación) and doc13 (antecedentes varios).
DOCUMENTOS_OBLIGATORIOS = [1, 2, 3, 4, 7, 8, 14]
DOCUMENTO_RENDICIONES = 5
# Added to the list after forms were already being sent: a subsanación that keeps
# them locked can't add them, so they are only checked while they can be changed
DOCUMENTOS_NUEVOS = {7}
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

# Characters the F-2.A accepts while typing these names (the same filters as the
# frontend's utils/formHelpers.js: soloLetras and soloNombreInstitucion)
_LETRAS = 'A-Za-zÁÉÍÓÚáéíóúÑñÜü'
SOLO_LETRAS_RE = re.compile(rf"[{_LETRAS}\s'.-]+")
NOMBRE_INSTITUCION_RE = re.compile(rf"[{_LETRAS}0-9°º\s'.-]+")  # digits only for "N° 12"
TIENE_LETRA_RE = re.compile(rf'[{_LETRAS}]')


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


def _todo_editable(paso, campo):
    return True


def hoy():
    """Today in Chile (the server may run in UTC: after 21:00 its date is already tomorrow)."""
    return timezone.localdate()


def _fecha(valor):
    """'AAAA-MM-DD' (or longer, e.g. an ISO datetime) as a date, or None if it isn't one."""
    try:
        return date.fromisoformat(str(valor or '')[:10])
    except ValueError:
        return None


def _texto(valor):
    return str(valor or '').strip()


def _largo_fuera_de_rango(valor, minimo, maximo=None):
    """True when a text the applicant filled in is shorter than `minimo` (or longer than `maximo`)."""
    largo = len(_texto(valor))
    return largo < minimo or (maximo is not None and largo > maximo)


# Limits the forms check while typing (Formulario2A3/2A4/2A5.jsx), mirrored here
MAX_AREAS_DESTINO = 3
MAX_MESES_PROGRAMA_CAJA = 6
ANIOS_HISTORIAL = 3  # paso 5: projects of this year or the two before


def errores_form2a(data, archivos_nuevos=(), editable=_todo_editable):
    """
    `data` maps 'pasoN_data' to the submitted step data; `archivos_nuevos` are the
    upload field names sent in the same request. `editable(paso, campo)` says
    whether the applicant can still change a field (subsanacion.campo_editable):
    the checks added after forms were already being sent skip the fields a
    subsanación keeps locked. Returns a list of messages.
    """
    errores = []
    paso1 = data.get('paso1_data') or {}
    paso2 = data.get('paso2_data') or {}
    paso3 = data.get('paso3_data') or {}
    paso4 = data.get('paso4_data') or {}
    paso5 = data.get('paso5_data') or {}
    paso6 = data.get('paso6_data') or {}

    # Paso 1
    if paso1.get('rut') and not rut_valido(paso1['rut']):
        errores.append('Paso 1: el RUT de la institución no es válido.')
    institucion = str(paso1.get('institucion') or '').strip()
    if institucion and editable('paso1', 'institucion') and not (
            NOMBRE_INSTITUCION_RE.fullmatch(institucion) and TIENE_LETRA_RE.search(institucion)):
        errores.append('Paso 1: el nombre de la institución solo puede tener letras, y números solo para «N°».')
    emisor = str(paso1.get('certificado_institucion') or '').strip()
    if emisor and editable('paso1', 'certificado_institucion') and not SOLO_LETRAS_RE.fullmatch(emisor):
        errores.append('Paso 1: la institución que emitió el certificado de vigencia solo puede tener letras.')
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
    if editable('paso1', 'directiva'):
        cedulas_malas = [
            str(m.get('cargo') or '').strip() or f'fila {i}'
            for i, m in enumerate(miembros, start=1)
            if str(m.get('cedula') or '').strip() and not rut_valido(m['cedula'])
        ]
        if cedulas_malas:
            errores.append(f'Paso 1: la cédula de la directiva no es válida, revise el dígito verificador '
                           f'({", ".join(cedulas_malas)}).')
    # The certificate's age is judged while it can still be changed: in a subsanación that
    # keeps it locked, one that was valid when sent may be older now and can't be replaced
    fecha = paso1.get('certificado_fecha')
    if fecha and editable('paso1', 'certificado_fecha'):
        certificado = _fecha(fecha)
        if certificado is None:
            errores.append('Paso 1: la fecha del certificado de vigencia no es válida.')
        elif certificado < hoy() - timedelta(days=CERTIFICADO_MAX_DIAS):
            errores.append(f'Paso 1: el certificado de vigencia no puede tener más de {CERTIFICADO_MAX_DIAS} días de antigüedad.')
        elif certificado > hoy():
            errores.append('Paso 1: la fecha del certificado de vigencia no puede ser posterior a hoy.')
    decreto = _fecha(paso1.get('fecha_decreto'))
    if decreto and decreto > hoy() and editable('paso1', 'fecha_decreto'):
        errores.append('Paso 1: la fecha del decreto o resolución no puede ser posterior a hoy.')

    # Paso 2
    if paso2.get('rut') and not rut_valido(paso2['rut']):
        errores.append('Paso 2: el RUT del representante legal no es válido.')
    if editable('paso2', 'comuna'):
        comuna = _texto(paso2.get('comuna'))
        if not comuna:
            errores.append('Paso 2: falta la comuna del representante legal.')
        elif not (SOLO_LETRAS_RE.fullmatch(comuna) and TIENE_LETRA_RE.search(comuna)):
            errores.append('Paso 2: la comuna del representante legal solo puede tener letras.')
    if paso2.get('telefono') and not telefono_valido(paso2['telefono']):
        errores.append('Paso 2: el teléfono del representante legal no es válido (debe ser un celular: +56 9 y 8 dígitos).')
    correo_representante = (paso2.get('correo') or '').strip()
    if correo_representante and editable('paso2', 'correo') and not correo_valido(correo_representante):
        errores.append('Paso 2: el correo electrónico del representante legal no es válido.')
    if (paso2.get('correo') or '').strip() != (paso2.get('correo_confirmacion') or '').strip():
        errores.append('Paso 2: los correos electrónicos no coinciden.')
    if not paso2.get('documento_representacion') and 'documento_representacion' not in archivos_nuevos:
        errores.append('Paso 2: falta el documento que acredita la representación.')

    # Paso 3: at most 3 areas
    areas = paso3.get('areas_destino')
    if isinstance(areas, list) and len(areas) > MAX_AREAS_DESTINO and editable('paso3', 'areas_destino'):
        errores.append(f'Paso 3: seleccione como máximo {MAX_AREAS_DESTINO} áreas de destino.')

    # Paso 4: the cash program must add up to the requested amount, in 6 months at most
    programa = paso4.get('programa_caja')
    if isinstance(programa, dict):
        montos = [v for v in (_monto(x) for x in programa.values()) if v > 0]
        if sum(montos) != _monto(paso4.get('monto_total')):
            errores.append('Paso 4: el total del programa de caja debe coincidir con el monto total solicitado.')
        if len(montos) > MAX_MESES_PROGRAMA_CAJA and editable('paso4', 'programa_caja'):
            errores.append(f'Paso 4: el programa de caja puede tener montos en {MAX_MESES_PROGRAMA_CAJA} meses como máximo.')
    else:
        errores.append('Paso 4: falta el programa de caja.')

    # Paso 5: the earlier projects, when the organization says it took part in programs
    if editable('paso5', 'haParticipado') or editable('paso5', 'historial_proyectos'):
        errores += _errores_historial(paso5)

    # Paso 6: mandatory documents (rendiciones only for organizations that took part before)
    documentos = paso6.get('documentos') if isinstance(paso6.get('documentos'), dict) else {}
    obligatorios = DOCUMENTOS_OBLIGATORIOS + ([DOCUMENTO_RENDICIONES] if paso5.get('haParticipado') is not False else [])
    faltantes = [
        f'doc{n}' for n in sorted(obligatorios)
        if not paso6.get(f'doc{n}') and not documentos.get(f'doc{n}') and f'doc{n}' not in archivos_nuevos
        and (n not in DOCUMENTOS_NUEVOS | {DOCUMENTO_RENDICIONES} or editable('paso6', f'doc{n}'))
    ]
    if faltantes:
        errores.append(f'Paso 6: faltan documentos obligatorios ({", ".join(faltantes)}).')

    return errores


def _errores_historial(paso5):
    """F-2.A paso 5 (Formulario2A5.jsx): answered, and with at least one whole project of the last 3 years."""
    participo = paso5.get('haParticipado')
    if participo is None:
        return ['Paso 5: indique si la organización ha participado en programas anteriores.']
    if participo is not True:
        return []
    filas = [f for f in (paso5.get('historial_proyectos') or []) if isinstance(f, dict)]
    campos = ('year', 'project', 'financing', 'amount', 'delivery_date', 'submission_date')  # the website is optional
    if not any(all(_texto(f.get(c)) for c in campos) for f in filas):
        return ['Paso 5: complete al menos un proyecto anterior (todos sus datos, salvo el sitio web).']
    errores = []
    este_anio = hoy().year
    for numero, fila in enumerate(filas, start=1):
        if not any(_texto(fila.get(c)) for c in (*campos, 'website')):
            continue  # an empty row is left out
        if not all(_texto(fila.get(c)) for c in campos):
            errores.append(f'Paso 5: complete todos los datos del proyecto {numero} (salvo el sitio web) o elimínelo.')
            continue
        anio = _texto(fila.get('year'))
        if not anio.isdigit() or not este_anio - ANIOS_HISTORIAL < int(anio) <= este_anio:
            errores.append(f'Paso 5: el proyecto {numero} debe ser de los últimos {ANIOS_HISTORIAL} años '
                           f'({este_anio - ANIOS_HISTORIAL + 1} a {este_anio}).')
            continue
        entrega, rendicion = _fecha(fila.get('delivery_date')), _fecha(fila.get('submission_date'))
        if any(f and f.year != int(anio) for f in (entrega, rendicion)):
            errores.append(f'Paso 5: las fechas del proyecto {numero} deben ser del año {anio}.')
        elif entrega and rendicion and rendicion < entrega:
            errores.append(f'Paso 5: en el proyecto {numero}, la rendición no puede ser anterior a la entrega del aporte.')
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


def _mes(valor):
    """'AAAA-MM' (an activity's month) as (year, month), or None."""
    m = re.fullmatch(r'(\d{4})-(\d{2})', _texto(valor))
    return (int(m[1]), int(m[2])) if m and 1 <= int(m[2]) <= 12 else None


def _entero(valor):
    texto = _texto(valor)
    return int(texto) if texto.isdigit() else None


# Lengths and limits the F-2.B steps check while typing (Formulario2B1..6.jsx)
LARGOS_2B = {
    'titulo': (10, 200), 'pregunta': (30, 500), 'objetivoGeneral': (20, 500), 'objetivoEspecifico': (15, 300),
    'caracteristicas': (30, 1500), 'actividad': (10, 200), 'responsable': (3, 100), 'difusion': (20, 500),
    'resultado': (10, 300),
}
MAX_BENEFICIARIOS_DIRECTOS = 100_000
MAX_BENEFICIARIOS_INDIRECTOS = 1_000_000
MAX_INFORMACION_RELEVANTE = 1500
MAX_ANTECEDENTE_ACTIVIDAD = 200
JUSTIFICACION_CRITERIOS = {  # criterion -> (where its justification is, minimum length, name)
    'originalidad': (('definicionDiagnostico',), 30, 'originalidad e innovación'),
    'inclusion': (('accionesInclusion', 'accion1'), 20, 'inclusión'),
    'genero': (('accionGenero',), 20, 'enfoque de género'),
    'ambiental': (('accionesAmbiental', 'medida'), 20, 'impacto ambiental'),
}


def _errores_pasos_2b(data, editable):
    """F-2.B steps 1 to 6: the same lengths and limits the screens ask for."""
    errores = []
    paso1 = data.get('paso1_data') or {}
    paso2 = data.get('paso2_data') or {}
    paso3 = data.get('paso3_data') or {}
    paso4 = data.get('paso4_data') or {}
    paso5 = data.get('paso5_data') or {}
    paso6 = data.get('paso6_data') or {}

    # Paso 1
    if editable('paso1', 'titulo') and _largo_fuera_de_rango(paso1.get('titulo'), *LARGOS_2B['titulo']):
        errores.append('Paso 1: el título debe tener entre 10 y 200 caracteres.')
    cortas = [str(n) for n in range(1, 5)
              if editable('paso1', f'pregunta{n}') and _largo_fuera_de_rango(paso1.get(f'pregunta{n}'), *LARGOS_2B['pregunta'])]
    if cortas:
        errores.append(f'Paso 1: cada respuesta del diagnóstico debe tener entre 30 y 500 caracteres '
                       f'(pregunta {", ".join(cortas)}).')
    if editable('paso1', 'informacionRelevante') and len(_texto(paso1.get('informacionRelevante'))) > MAX_INFORMACION_RELEVANTE:
        errores.append(f'Paso 1: la información relevante puede tener hasta {MAX_INFORMACION_RELEVANTE} caracteres.')

    # Paso 2
    if editable('paso2', 'objetivoGeneral') and _largo_fuera_de_rango(paso2.get('objetivoGeneral'), *LARGOS_2B['objetivoGeneral']):
        errores.append('Paso 2: el objetivo general debe tener entre 20 y 500 caracteres.')
    if editable('paso2', 'objetivosEspecificos'):
        especificos = [_texto(o) for o in (paso2.get('objetivosEspecificos') or []) if isinstance(o, str) and _texto(o)]
        if not especificos:
            errores.append('Paso 2: falta al menos un objetivo específico.')
        elif any(_largo_fuera_de_rango(o, *LARGOS_2B['objetivoEspecifico']) for o in especificos):
            errores.append('Paso 2: cada objetivo específico debe tener entre 15 y 300 caracteres.')

    # Paso 3
    for campo, maximo, nombre in (('numeroBeneficiariosDirectos', MAX_BENEFICIARIOS_DIRECTOS, 'directos'),
                                  ('numeroBeneficiariosIndirectos', MAX_BENEFICIARIOS_INDIRECTOS, 'indirectos')):
        numero = _entero(paso3.get(campo))
        if _texto(paso3.get(campo)) and editable('paso3', campo) and (numero is None or numero > maximo):
            errores.append(f'Paso 3: el número de beneficiarios {nombre} debe ser un número entero de 0 a {maximo:,}.'
                           .replace(',', '.'))
    for campo, nombre in (('caracteristicasBeneficiariosDirectos', 'directos'),
                          ('caracteristicasBeneficiariosIndirectos', 'indirectos')):
        if editable('paso3', campo) and _largo_fuera_de_rango(paso3.get(campo), *LARGOS_2B['caracteristicas']):
            errores.append(f'Paso 3: las características de los beneficiarios {nombre} deben tener entre 30 y 1500 caracteres.')

    # Paso 4: each chosen criterion with its justification
    criterios = paso4.get('criteriosSeleccionados') if isinstance(paso4.get('criteriosSeleccionados'), list) else []
    for criterio in criterios:
        ruta, minimo, nombre = JUSTIFICACION_CRITERIOS.get(criterio, (None, 0, ''))
        if ruta is None or not editable('paso4', ruta[0]):
            continue
        valor = paso4.get(ruta[0])
        if len(ruta) > 1:
            valor = valor.get(ruta[1]) if isinstance(valor, dict) else None
        if len(_texto(valor)) < minimo:
            errores.append(f'Paso 4: justifique el criterio de {nombre} con al menos {minimo} caracteres.')

    # Paso 5: activities (at least one; an empty row is left out) and the communication plan
    if editable('paso5', 'actividades'):
        actividades = [a for a in (paso5.get('actividades') or []) if isinstance(a, dict)
                       and any(_texto(a.get(c)) for c in ('actividad', 'fechaInicio', 'fechaTermino', 'responsable'))]
        if not actividades:
            errores.append('Paso 5: complete al menos una actividad del plan de acción.')
        for numero, act in enumerate(actividades, start=1):
            inicio, termino = _mes(act.get('fechaInicio')), _mes(act.get('fechaTermino'))
            if (_largo_fuera_de_rango(act.get('actividad'), *LARGOS_2B['actividad'])
                    or _largo_fuera_de_rango(act.get('responsable'), *LARGOS_2B['responsable'])
                    or inicio is None or termino is None):
                errores.append(f'Paso 5: complete la actividad {numero}: descripción de 10 a 200 caracteres, '
                               'mes de inicio y de término, y responsable de 3 a 100 caracteres.')
            elif termino < inicio:
                errores.append(f'Paso 5: en la actividad {numero}, el término no puede ser anterior al inicio.')
            if len(_texto(act.get('antecedente'))) > MAX_ANTECEDENTE_ACTIVIDAD:
                errores.append(f'Paso 5: los antecedentes de la actividad {numero} pueden tener hasta '
                               f'{MAX_ANTECEDENTE_ACTIVIDAD} caracteres.')
    if editable('paso5', 'planDifusion'):
        plan = paso5.get('planDifusion') if isinstance(paso5.get('planDifusion'), dict) else {}
        if any(_largo_fuera_de_rango(plan.get(c), *LARGOS_2B['difusion'])
               for c in ('registroFotografico', 'mediosDifusion', 'hitoComunicacional')):
            errores.append('Paso 5: el registro fotográfico, los medios de difusión y el hito comunicacional '
                           'deben tener entre 20 y 500 caracteres cada uno.')

    # Paso 6: expected results (at least one; an empty row is left out)
    if editable('paso6', 'resultados'):
        resultados = [r for r in (paso6.get('resultados') or []) if isinstance(r, dict)
                      and any(_texto(r.get(c)) for c in ('resultado', 'nivelExito', 'mediosVerificacion'))]
        if not resultados:
            errores.append('Paso 6: complete al menos un resultado esperado.')
        for numero, res in enumerate(resultados, start=1):
            if (_largo_fuera_de_rango(res.get('resultado'), *LARGOS_2B['resultado'])
                    or _largo_fuera_de_rango(res.get('mediosVerificacion'), *LARGOS_2B['resultado'])
                    or not _texto(res.get('nivelExito'))):
                errores.append(f'Paso 6: complete el resultado {numero}: descripción y medios de verificación '
                               'de 10 a 300 caracteres, y su nivel de éxito.')
    return errores


def errores_form2b(data, paso4_2a, archivos_nuevos=(), editable=_todo_editable):
    """
    Business rules for submitting Form 2B. `data` maps 'pasoN_data' to the step
    data; `editable` as in errores_form2a (the rules of steps 1-6 came after
    forms were already being sent). Returns a list of messages.
    """
    errores = _errores_pasos_2b(data, editable)
    paso7 = data.get('paso7_data') or {}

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
