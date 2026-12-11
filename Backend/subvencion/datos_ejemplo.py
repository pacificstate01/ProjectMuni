"""
Fake but schema-valid (v1) form data for the demo/seed scripts. A test checks
it against the JSON Schemas, so the scripts can't drift from the real shape.
"""
import random

TIPOS_CUENTA = ['De ahorro', 'Corriente', 'A la vista']
BANCOS = ['BE', 'BC', 'SA', 'BCI']
AREAS = ['Educación y Cultura', 'Turismo, deporte y recreación', 'Promoción de la igualdad entre hombres y mujeres.']


def _clp(n):
    return f'{n:,}'.replace(',', '.')


def _dv(cuerpo):
    """Check digit of a RUT body (modulo 11)."""
    total, factor = 0, 2
    for digito in reversed(str(cuerpo)):
        total += int(digito) * factor
        factor = factor + 1 if factor < 7 else 2
    resto = 11 - total % 11
    return 'K' if resto == 10 else ('0' if resto == 11 else str(resto))


def _rut(cuerpo):
    """A valid RUT as the forms store it: full ('76.354.771-K'), body ('76.354.771') and check digit."""
    con_puntos = f'{cuerpo:,}'.replace(',', '.')
    dv = _dv(cuerpo)
    return f'{con_puntos}-{dv}', con_puntos, dv


def _miembro(cargo, nombre, cuerpo, telefono):
    cedula, cedula_body, cedula_dv = _rut(cuerpo)
    return {'cargo': cargo, 'nombre': nombre, 'cedula': cedula, 'cedula_body': cedula_body, 'cedula_dv': cedula_dv,
            'telefono': telefono}


def form2a(institucion, monto, banco=None, tipo_cuenta=None):
    from datetime import timedelta
    from django.utils import timezone
    hace_un_mes = (timezone.localdate() - timedelta(days=30)).isoformat()  # certificate: at most 180 days old
    rut, rut_body, rut_dv = _rut(random.randint(70_000_000, 79_999_999))
    rut_rep, rut_rep_body, rut_rep_dv = _rut(11_111_111)
    telefono = str(random.randint(10_000_000, 99_999_999))  # the 8 digits after +56 9
    correo = f'contacto@{institucion.lower().replace(" ", "")[:15]}.cl'
    return {
        'paso1_data': {
            'institucion': institucion, 'numero_decreto': str(random.randint(100, 9999)),
            'entidad_decreto': 'Registro Civil', 'fecha_decreto': '2020-01-01',
            'rut': rut, 'rut_body': rut_body, 'rut_dv': rut_dv,
            'domicilio': f'Calle Bolognesi #{random.randint(100, 999)}', 'telefono': telefono,
            'correo': correo, 'correo_confirmacion': correo,
            'banco': banco or random.choice(BANCOS), 'tipo_cuenta': tipo_cuenta or random.choice(TIPOS_CUENTA),
            'numero_cuenta': str(random.randint(100000000, 999999999)), 'objetivos': f'Objetivos de {institucion}',
            'certificado_numero': str(random.randint(1, 999)), 'certificado_fecha': hace_un_mes,
            'certificado_institucion': 'Registro Civil',
            'directiva': [
                _miembro('Presidente', 'Representante', 11_111_111, telefono),
                _miembro('Tesorero', 'Tesorera de ejemplo', 12_345_678, telefono),
                _miembro('Secretario', 'Secretario de ejemplo', 9_876_543, telefono),
            ],
        },
        'paso2_data': {'nombre': 'Representante', 'rut': rut_rep, 'rut_body': rut_rep_body, 'rut_dv': rut_rep_dv,
                       'domicilio': 'Calle 18 de Septiembre 1234', 'comuna': 'Arica',
                       'telefono': telefono, 'correo': correo, 'correo_confirmacion': correo},
        'paso3_data': {'areas_destino': [random.choice(AREAS)],
                       'colaboracion_municipal': 'Apoya las actividades comunitarias de la municipalidad'},
        'paso4_data': {'monto_total': _clp(monto), 'numero_cuotas': '1',
                       'plazo_maximo': '10 días hábiles antes de la siguiente cuota.',
                       'programa_caja': {'enero': _clp(monto)}},
        'paso5_data': {'haParticipado': False},
        'paso6_data': {'no_residente': False},
    }


def form2b(titulo, monto):
    # Texts as long as the F-2.B screens ask (reglas.LARGOS_2B)
    return {
        'paso1_data': {'titulo': titulo,
                       'pregunta1': 'Faltan espacios de encuentro y actividades para los vecinos del sector.',
                       'pregunta2': 'Los vecinos no tienen dónde reunirse ni actividades cerca de sus casas.',
                       'pregunta3': 'Fortalece la vida comunitaria y la participación de los vecinos.',
                       'pregunta4': 'El sector seguiría sin actividades y con poca participación vecinal.'},
        'paso2_data': {'objetivoGeneral': f'Ejecutar el proyecto {titulo} con los vecinos del sector',
                       'objetivosEspecificos': ['Realizar talleres mensuales para los vecinos']},
        'paso3_data': {'numeroBeneficiariosDirectos': str(random.randint(10, 200)),
                       'caracteristicasBeneficiariosDirectos': 'Vecinos y vecinas del sector, de todas las edades',
                       'numeroBeneficiariosIndirectos': str(random.randint(50, 500)),
                       'caracteristicasBeneficiariosIndirectos': 'Familias y comunidad del barrio y sus alrededores'},
        'paso4_data': {'criteriosSeleccionados': ['genero'],
                       'accionGenero': 'Participación equitativa de hombres y mujeres en cada taller'},
        'paso5_data': {'actividades': [{'actividad': 'Actividad principal del proyecto', 'fechaInicio': '2026-03',
                                        'fechaTermino': '2026-06', 'responsable': 'Directiva'}],
                       'planDifusion': {'registroFotografico': 'Fotografías de cada actividad realizada',
                                        'mediosDifusion': 'Redes sociales y afiches en la sede vecinal',
                                        'hitoComunicacional': 'Ceremonia de cierre abierta a la comunidad'}},
        'paso6_data': {'resultados': [{'resultado': 'Vecinos participan en los talleres', 'nivelExito': '80',
                                       'mediosVerificacion': 'Listas de asistencia firmadas'}]},
        'paso7_data': {'presupuesto': [{'categoria': 'Otros (especificar).', 'items': [
            {'detalle': 'Gasto', 'cantidad': '1', 'precioUnitario': str(monto), 'valorTotal': str(monto)}]}],
            'incluyeServiciosHonorarios': False},
    }


def postulacion(usuario, concurso, estado, fecha_envio=None, fecha_creacion=None, comentarios='', **campos):
    """
    A demo postulación in any state that satisfies the DB integrity constraints
    (submission date and folio once sent, evaluator on a verdict, ...). It is
    created as a draft and moved with a single UPDATE: fecha_creacion is
    auto_now_add and the constraints are checked on the final row. Only for
    the DEBUG seed scripts: real state changes go through the state machine.
    """
    from datetime import timedelta
    from django.db import transaction
    from django.utils import timezone
    from backend import estados
    from backend.maquina_estados import usuario_sistema
    from backend.models import Postulacion

    with transaction.atomic():
        p = Postulacion.objects.create(usuario=usuario, concurso=concurso)
        if fecha_creacion:
            campos['fecha_creacion'] = fecha_creacion
        if estado != estados.BORRADOR:
            fecha_envio = fecha_envio or timezone.now()
            campos.update(estado=estado, fecha_envio=fecha_envio, comentarios_admin=comentarios,
                          fecha_creacion=min(campos.get('fecha_creacion', p.fecha_creacion), fecha_envio))
            if estado in estados.ENVIADOS:
                campos['codigo_folio'] = Postulacion.generate_folio(concurso)
            if estado == estados.REQUIERE_SUBSANACION or estado in estados.RESUELTOS:
                campos.update(evaluado_por=usuario_sistema(), fecha_evaluacion=fecha_envio + timedelta(days=1))
            if estado == estados.REQUIERE_SUBSANACION:
                campos['fecha_subsanacion'] = fecha_envio + timedelta(days=1)
        if campos:
            Postulacion.objects.filter(pk=p.pk).update(**campos)
            p.refresh_from_db()
    return p
