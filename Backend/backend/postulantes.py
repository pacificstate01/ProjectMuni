"""
Applicant management for the Inspector Jefe and the superadmin (read only).
An applicant ("postulante") is any account that is neither a reviewer nor a superuser.
"""
from django.contrib.auth import get_user_model
from django.db.models import Count, Max, Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import estados
from .maquina_estados import SISTEMA_EMAIL
from .models import HistorialEstado, Postulacion
from .rut import formatear_rut, rut_compacto

User = get_user_model()

SIN_PERMISO = {'error': 'No tiene permisos para ver los postulantes.'}


def _puede_ver(user):
    return user.is_superuser or (user.is_inspector and user.can_create_admins)


def _postulantes():
    # The system's technical account (evaluator of automatic closes) is not an applicant
    return User.objects.filter(is_inspector=False, is_superuser=False).exclude(email=SISTEMA_EMAIL)


def _nombre(user):
    if user is None:
        return None
    if user.person_type == 'juridica' and user.razon_social:
        return user.razon_social
    partes = (user.primer_nombre, user.segundo_nombre, user.primer_apellido, user.segundo_apellido)
    return ' '.join(p for p in partes if p) or user.email


def _identificacion(user):
    """'12.345.678-K' (as every screen shows a RUT) or 'Pasaporte AB123456'."""
    if user.identification_type == 'passport':
        return f'Pasaporte {user.passport}' if user.passport else ''
    return formatear_rut(user.rut_completo)


class PaginacionPostulantes(PageNumberPagination):
    page_size = 20


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def lista_postulantes(request):
    """Applicants, newest first; ?search= by name, RUT, passport or email; ?page=."""
    if not _puede_ver(request.user):
        return Response(SIN_PERMISO, status=status.HTTP_403_FORBIDDEN)
    qs = _postulantes().annotate(
        total_postulaciones=Count('postulaciones', distinct=True),
        enviadas=Count('postulaciones', filter=Q(postulaciones__fecha_envio__isnull=False), distinct=True),
        ultima_actividad=Max('postulaciones__fecha_actualizacion'),
    ).order_by('-date_joined', '-id')
    for palabra in request.query_params.get('search', '').split():
        filtro = (
            Q(primer_nombre__icontains=palabra) | Q(segundo_nombre__icontains=palabra)
            | Q(primer_apellido__icontains=palabra) | Q(segundo_apellido__icontains=palabra)
            | Q(razon_social__icontains=palabra) | Q(rut_completo__icontains=palabra)
            | Q(rut__icontains=palabra) | Q(passport__icontains=palabra) | Q(email__icontains=palabra)
        )
        # A RUT typed with dots or hyphen ("12.345.678-K") against the stored "12345678K"
        compacto = rut_compacto(palabra)
        if compacto:
            filtro |= Q(rut_completo__icontains=compacto)
        qs = qs.filter(filtro)
    paginador = PaginacionPostulantes()
    pagina = paginador.paginate_queryset(qs, request)
    return paginador.get_paginated_response([{
        'id': u.id,
        'nombre': _nombre(u),
        'tipo_persona': u.get_person_type_display(),
        'identificacion': _identificacion(u),
        'email': u.email,
        'is_active': u.is_active,
        'fecha_registro': u.date_joined,
        'total_postulaciones': u.total_postulaciones,
        'enviadas': u.enviadas,
        'ultima_actividad': u.ultima_actividad,
    } for u in pagina])


def _movimiento(h):
    return {
        'fecha': h.fecha,
        'estado_anterior_label': estados.ETIQUETAS.get(h.estado_anterior, '') if h.estado_anterior else '',
        'estado_nuevo': h.estado_nuevo,
        'estado_nuevo_label': estados.ETIQUETAS.get(h.estado_nuevo, h.estado_nuevo),
        'origen_label': h.get_origen_display(),
        'usuario_nombre': _nombre(h.usuario) if h.usuario else None,
        'motivo': h.motivo,
    }


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def detalle_postulante(request, pk):
    """An applicant's data and every postulación with its subsanaciones, result and history."""
    if not _puede_ver(request.user):
        return Response(SIN_PERMISO, status=status.HTTP_403_FORBIDDEN)
    usuario = get_object_or_404(_postulantes(), pk=pk)
    postulaciones = (
        Postulacion.objects.filter(usuario=usuario)
        .select_related('concurso', 'evaluado_por')
        .prefetch_related(Prefetch('historial', queryset=HistorialEstado.objects.select_related('usuario')))
        .order_by('-fecha_creacion', '-id')
    )
    datos = []
    for p in postulaciones:
        historial = list(p.historial.all())
        vencida = p.estado == estados.NO_ADMISIBLE and any(
            h.origen == estados.ORIGEN_SISTEMA_VENCIMIENTO for h in historial)
        datos.append({
            'id': p.id,
            'concurso': p.concurso.nombre,
            'folio': p.codigo_folio,
            'estado': p.estado,
            'estado_label': Postulacion.ETIQUETA_VENCIDA if vencida else estados.ETIQUETAS.get(p.estado, p.estado),
            'vencida_por_plazo': vencida,
            'titulo_proyecto': p.titulo_proyecto,
            'nombre_institucion': p.nombre_institucion,
            'monto_solicitado': p.monto_solicitado,
            'fecha_creacion': p.fecha_creacion,
            'fecha_envio': p.fecha_envio,
            'subsanaciones': sum(1 for h in historial if h.estado_nuevo == estados.REQUIERE_SUBSANACION),
            'fecha_subsanacion': p.fecha_subsanacion,
            'fecha_limite_subsanacion': p.fecha_limite_subsanacion,
            'dias_restantes_subsanacion': p.dias_restantes_subsanacion,
            'subsanacion_expirada': p.subsanacion_expirada,
            'evaluado_por': _nombre(p.evaluado_por) if p.evaluado_por else None,
            'fecha_evaluacion': p.fecha_evaluacion,
            'historial': [_movimiento(h) for h in reversed(historial)],  # most recent first
        })
    return Response({
        'datos': {
            'id': usuario.id,
            'nombre': _nombre(usuario),
            'tipo_persona': usuario.get_person_type_display(),
            'es_juridica': usuario.person_type == 'juridica',
            'razon_social': usuario.razon_social,
            'representante': ' '.join(p for p in (usuario.primer_nombre, usuario.segundo_nombre,
                                                  usuario.primer_apellido, usuario.segundo_apellido) if p),
            'identificacion': _identificacion(usuario),
            'email': usuario.email,
            'is_active': usuario.is_active,
            'fecha_registro': usuario.date_joined,
            'ultimo_acceso': usuario.last_login,
        },
        'resumen': {
            'total': len(datos),
            'admisibles': sum(1 for p in datos if p['estado'] == estados.ADMISIBLE),
            'no_admisibles': sum(1 for p in datos if p['estado'] == estados.NO_ADMISIBLE),
            'en_subsanacion': sum(1 for p in datos if p['estado'] == estados.REQUIERE_SUBSANACION),
        },
        'postulaciones': datos,
    })
