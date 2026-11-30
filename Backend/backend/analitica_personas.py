"""
Analytics by person: applicants (who sends more, who gets more admisibles or
no admisibles) and reviewers (who admits / rejects more, how long each one takes).
Same filters as the rest of the analytics (concurso, estados, years, dates).
"""
from statistics import median

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import estados
from .analytics import NO_AUTORIZADO, _filter_postulaciones, _puede_ver_analitica
from .models import HistorialEstado, Postulacion
from .postulantes import _nombre, _postulantes

User = get_user_model()

TOP = 10
# Reviewer decisions whose time is measured from the start of the review
DECISIONES = (estados.ADMISIBLE, estados.NO_ADMISIBLE, estados.REQUIERE_SUBSANACION)


def _tasa(parte, total):
    return round(parte * 100 / total, 1) if total else None


def _ranking(filas, clave, top=TOP):
    """The rows with the highest `clave` (ties: more sent first), without zeros."""
    con_valor = [f for f in filas if f[clave]]
    return sorted(con_valor, key=lambda f: (-f[clave], -f['enviadas'], f['nombre'] or ''))[:top]


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def analitica_postulantes(request):
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    postulaciones = _filter_postulaciones(Postulacion.objects.filter(usuario__in=_postulantes()), request)
    por_usuario = (
        postulaciones.order_by().values('usuario')
        .annotate(
            total=Count('id'),
            enviadas=Count('id', filter=Q(fecha_envio__isnull=False)),
            admisibles=Count('id', filter=Q(estado=estados.ADMISIBLE)),
            no_admisibles=Count('id', filter=Q(estado=estados.NO_ADMISIBLE)),
            en_proceso=Count('id', filter=Q(estado__in=estados.EN_EVALUACION | {estados.REQUIERE_SUBSANACION})),
        )
    )
    subsanaciones = dict(
        HistorialEstado.objects.filter(postulacion__in=postulaciones, estado_nuevo=estados.REQUIERE_SUBSANACION)
        .order_by().values_list('postulacion__usuario').annotate(n=Count('id'))
    )
    usuarios = User.objects.in_bulk([r['usuario'] for r in por_usuario])

    filas = []
    for r in por_usuario:
        u = usuarios[r['usuario']]
        filas.append({
            'id': u.id,
            'nombre': _nombre(u),
            'email': u.email,
            'total': r['total'],
            'enviadas': r['enviadas'],
            'admisibles': r['admisibles'],
            'no_admisibles': r['no_admisibles'],
            'en_proceso': r['en_proceso'],
            'subsanaciones': subsanaciones.get(u.id, 0),
        })

    con_envios = [f for f in filas if f['enviadas']]
    rankings = {
        'mas_admisibles': _ranking(filas, 'admisibles'),
        'mas_no_admisibles': _ranking(filas, 'no_admisibles'),
        'mas_subsanaciones': _ranking(filas, 'subsanaciones'),
        'mas_enviadas': _ranking(filas, 'enviadas'),
    }
    return Response({
        # Counts, not rates: who has the most admisibles, rejections and subsanaciones
        'resumen': {
            'postulantes': len(filas),
            'postulantes_con_envios': len(con_envios),
            'admisibles': sum(f['admisibles'] for f in filas),
            'no_admisibles': sum(f['no_admisibles'] for f in filas),
            'subsanaciones': sum(f['subsanaciones'] for f in filas),
        },
        # The leader of each ranking (the first one)
        'destacados': {clave: (filas_ranking[0] if filas_ranking else None) for clave, filas_ranking in rankings.items()},
        'rankings': rankings,
        # The full table, the most admisibles first
        'postulantes': sorted(con_envios, key=lambda f: (-f['admisibles'], f['no_admisibles'], -f['enviadas'],
                                                          f['nombre'] or '')),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def analitica_revisores(request):
    """
    Per reviewer, from the state history: reviews started, decisions and their
    time. The time of a decision runs from the moment that postulación last went
    into "en revisión" (the review started) until the decision.
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    postulaciones = _filter_postulaciones(Postulacion.objects.all(), request)
    cambios = (
        HistorialEstado.objects.filter(postulacion__in=postulaciones)
        .order_by('postulacion_id', 'fecha', 'id')
        .values_list('postulacion_id', 'estado_nuevo', 'usuario_id', 'fecha')
    )
    revisores = {u.id: u for u in User.objects.filter(is_inspector=True)}
    datos = {}
    inicio_revision = {}  # postulación -> when its current review started
    for postulacion_id, estado_nuevo, usuario_id, fecha in cambios.iterator():
        if estado_nuevo == estados.EN_REVISION:
            inicio_revision[postulacion_id] = fecha
        if usuario_id not in revisores:
            continue
        d = datos.setdefault(usuario_id, {'conteo': {}, 'tiempos': [], 'postulaciones': set()})
        d['conteo'][estado_nuevo] = d['conteo'].get(estado_nuevo, 0) + 1
        d['postulaciones'].add(postulacion_id)
        if estado_nuevo in DECISIONES and postulacion_id in inicio_revision:
            d['tiempos'].append((fecha - inicio_revision[postulacion_id]).total_seconds() / 3600)

    filas = []
    for usuario_id, d in datos.items():
        u, c, tiempos = revisores[usuario_id], d['conteo'], d['tiempos']
        admisibles, no_admisibles = c.get(estados.ADMISIBLE, 0), c.get(estados.NO_ADMISIBLE, 0)
        filas.append({
            'id': u.id,
            'nombre': _nombre(u),
            'is_active': u.is_active,
            'rol': 'Superadministrador' if u.is_superuser else ('Inspector Jefe' if u.can_create_admins else 'Revisor'),
            'revisiones_iniciadas': c.get(estados.EN_REVISION, 0),
            'admisibles': admisibles,
            'no_admisibles': no_admisibles,
            'subsanaciones': c.get(estados.REQUIERE_SUBSANACION, 0),
            'anuladas': c.get(estados.ANULADA, 0),
            'decisiones': admisibles + no_admisibles,
            'postulaciones_atendidas': len(d['postulaciones']),
            'tasa_admision': _tasa(admisibles, admisibles + no_admisibles),
            'tasa_rechazo': _tasa(no_admisibles, admisibles + no_admisibles),
            'horas_promedio': round(sum(tiempos) / len(tiempos), 1) if tiempos else None,
            'horas_mediana': round(median(tiempos), 1) if tiempos else None,
            'decisiones_medidas': len(tiempos),
        })
    filas.sort(key=lambda f: (-f['decisiones'], -f['postulaciones_atendidas'], f['nombre'] or ''))

    def mayor(clave):
        candidatos = [f for f in filas if f[clave]]
        return max(candidatos, key=lambda f: (f[clave], f['decisiones'])) if candidatos else None

    con_tiempo = [f for f in filas if f['horas_promedio'] is not None]
    todos = [t for d in datos.values() for t in d['tiempos']]
    return Response({
        'resumen': {
            'revisores_con_actividad': len(filas),
            'decisiones': sum(f['decisiones'] for f in filas),
            'subsanaciones': sum(f['subsanaciones'] for f in filas),
            'horas_promedio': round(sum(todos) / len(todos), 1) if todos else None,
        },
        'destacados': {
            'mas_admite': mayor('admisibles'),
            'mas_rechaza': mayor('no_admisibles'),
            'mas_subsanaciones': mayor('subsanaciones'),
            'mas_rapido': min(con_tiempo, key=lambda f: f['horas_promedio']) if con_tiempo else None,
        },
        'revisores': filas,
    })
