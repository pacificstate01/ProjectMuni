"""
Demo-only tools, to show in a live demo what otherwise takes days.

They exist only when the DEMO_SIMULACIONES setting is on (env var, False by
default): otherwise the endpoints answer 404 as if they weren't there. Only the
Inspector Jefe and the superadmin can use them.
"""
import io
from datetime import timedelta

from django.conf import settings
from django.core.management import call_command
from django.db import transaction
from django.http import Http404
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import estados
from .models import HistorialEstado, Postulacion


def _fecha(dt):
    return timezone.localtime(dt).strftime('%d-%m-%Y %H:%M') if dt else None


def retroceder_subsanacion(p):
    """
    Moves the subsanación request of `p` 16 days back, so the deadline has passed.
    Its history row moves too, and so do the earlier steps that would now fall
    after it (submitted, review started): they are placed just before it, in
    their order, so the history stays chronological.
    """
    nueva = timezone.now() - timedelta(days=Postulacion.DIAS_LIMITE_SUBSANACION + 1)
    fila = p.historial.filter(estado_nuevo=estados.REQUIERE_SUBSANACION).order_by('-fecha', '-id').first()
    campos = {'fecha_subsanacion': nueva, 'fecha_evaluacion': nueva}
    if fila:
        previas = list(p.historial.filter(id__lt=fila.id, fecha__gte=nueva).order_by('fecha', 'id'))
        for i, h in enumerate(previas):
            fecha = nueva - timedelta(hours=len(previas) - i)
            HistorialEstado.objects.filter(pk=h.pk).update(fecha=fecha)
            if h.estado_nuevo == estados.ENVIADA:
                campos['fecha_envio'] = fecha
        HistorialEstado.objects.filter(pk=fila.pk).update(fecha=nueva)
    if p.fecha_envio and p.fecha_envio >= nueva and 'fecha_envio' not in campos:
        campos['fecha_envio'] = nueva - timedelta(hours=2)
    envio = campos.get('fecha_envio')
    if envio and p.fecha_creacion > envio:
        campos['fecha_creacion'] = envio  # a submission can't predate the creation
    Postulacion.objects.filter(pk=p.pk).update(**campos)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vencer_subsanacion(request):
    """
    Simulates that the 15-day subsanación deadline has passed for a postulación
    in "requiere subsanación" (body: {"folio": "..."}; without it, the oldest
    one) and runs the same job the scheduler runs every hour, which declares it
    no admisible.
    """
    if not getattr(settings, 'DEMO_SIMULACIONES', False):
        raise Http404
    user = request.user
    if not (user.is_superuser or getattr(user, 'can_create_admins', False)):
        return Response({'error': 'Solo el Inspector Jefe o el superadministrador.'}, status=403)

    folio = str(request.data.get('folio') or '').strip()
    qs = Postulacion.objects.filter(estado=estados.REQUIERE_SUBSANACION).select_related('usuario', 'concurso')
    if folio:
        qs = qs.filter(codigo_folio=folio)
    p = qs.order_by('fecha_subsanacion').first()
    if p is None:
        return Response({'error': f'No hay ninguna postulación en "Requiere subsanación"'
                                  f'{" con folio " + folio if folio else ""}.'}, status=404)

    antes = {'pedida': _fecha(p.fecha_subsanacion), 'plazo': _fecha(p.fecha_limite_subsanacion)}
    with transaction.atomic():
        retroceder_subsanacion(p)
    p.refresh_from_db()
    simulado = {'pedida': _fecha(p.fecha_subsanacion), 'plazo': _fecha(p.fecha_limite_subsanacion)}

    salida = io.StringIO()
    call_command('expire_subsanaciones', stdout=salida)

    p.refresh_from_db()
    ultimo = p.historial.order_by('-id').first()
    return Response({
        'folio': p.codigo_folio,
        'postulante': p.usuario.email,
        'concurso': p.concurso.nombre,
        'antes': antes,
        'simulado': simulado,
        'proceso': salida.getvalue().strip().splitlines()[-1],
        'estado': estados.ETIQUETAS[p.estado],
        'historial': f'{estados.ETIQUETAS.get(ultimo.estado_anterior)} -> {estados.ETIQUETAS[ultimo.estado_nuevo]} '
                     f'({ultimo.get_origen_display()})',
        'motivo': ultimo.motivo,
    })
