import logging
from rest_framework import viewsets, status, filters, permissions
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from django.core.exceptions import ObjectDoesNotExist
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction, IntegrityError
from django.db.models import Count
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404

# Models & Serializers
from .serializers import ConcursoSerializer, PostulacionSerializer
from .models import Concurso, Postulacion
from subvencion.subsanacion import FORM_PASOS, snapshot_campo
from subvencion import reglas
from . import notificaciones, estados

User = get_user_model()
logger = logging.getLogger(__name__)

class ConcursoViewSet(viewsets.ModelViewSet):
    queryset = Concurso.objects.all()
    serializer_class = ConcursoSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['estado']
    search_fields = ['nombre', 'descripcion']
    ordering_fields = ['fecha_creacion', 'fecha_apertura', 'fecha_cierre']
    
    def get_permissions(self):
        """Restrict write actions to admin/inspector users."""
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            class IsAdminOrInspector(permissions.BasePermission):
                def has_permission(self, request, view):
                    u = request.user
                    return u and u.is_authenticated and (u.is_superuser or getattr(u, 'is_inspector', False) or getattr(u, 'can_create_admins', False))
            return [IsAuthenticated(), IsAdminOrInspector()]
        return [IsAuthenticated()]

    def check_object_permissions(self, request, obj):
        """Additional check: only superusers, inspectors, or jefes can modify concursos."""
        super().check_object_permissions(request, obj)
        if self.action in ['update', 'partial_update', 'destroy']:
            user = request.user
            if not (user.is_superuser or user.is_inspector or user.can_create_admins):
                raise permissions.PermissionDenied('No tiene permisos para modificar concursos.')

    def destroy(self, request, *args, **kwargs):
        # Only the Inspector-Jefe can delete, and never a concurso with postulaciones
        # (deleting it would cascade to every postulación and form).
        if not (request.user.is_superuser or request.user.can_create_admins):
            return Response({'error': 'Solo el Inspector Jefe puede eliminar concursos.'}, status=403)
        concurso = self.get_object()
        if concurso.postulaciones.exists():
            return Response(
                {'error': 'No se puede eliminar un concurso que ya tiene postulaciones. Puede finalizarlo o cancelarlo.'},
                status=400,
            )
        return super().destroy(request, *args, **kwargs)

    def get_queryset(self):
        user = self.request.user
        base = Concurso.objects.annotate(
            _total_postulaciones=Count('postulaciones')
        ).order_by('-fecha_creacion')
        if user.is_superuser or user.can_create_admins or getattr(user, 'is_inspector', False):
            return base.all()
        return base.filter(estado='activo')

class PostulacionViewSet(viewsets.ReadOnlyModelViewSet):
    # Read-only: postulaciones are created and changed only through the actions
    # below (submit, evaluate, request corrections), never by raw create/update/delete.
    serializer_class = PostulacionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['estado', 'concurso', 'form2a_completado', 'form2b_completado']
    
    def get_queryset(self):
        user = self.request.user
        qs = Postulacion.objects.select_related('usuario', 'concurso', 'form2a', 'form2b')

        if user.is_superuser or user.can_create_admins or user.is_inspector:
            # The reviewer's list ignores drafts: they aren't submitted yet. Detail
            # actions still see them, so trying to evaluate a draft reports a clear error.
            if self.action == 'list':
                return qs.exclude(estado=estados.BORRADOR)
            return qs

        # Regular users only see their own
        return qs.filter(usuario=user)

    # --- ACTION: START (the applicant picks a concurso) ---
    @action(detail=False, methods=['post'])
    def iniciar(self, request):
        """Returns the applicant's postulación for the concurso, creating it in borrador."""
        concurso = get_object_or_404(Concurso, id=request.data.get('concurso_id'))
        existente = Postulacion.objects.filter(usuario=request.user, concurso=concurso).first()
        if existente is None and not concurso.recibe_postulaciones:
            return Response({'error': 'El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo).'},
                            status=status.HTTP_400_BAD_REQUEST)
        postulacion, creada = existente, False
        if postulacion is None:
            postulacion, creada = Postulacion.iniciar(request.user, concurso)
        data = self.get_serializer(postulacion).data
        return Response(data, status=status.HTTP_201_CREATED if creada else status.HTTP_200_OK)

    # --- ACTION: CHECK READINESS ---
    @action(detail=False, methods=['get'])
    def check_readiness(self, request):
        concurso_id = request.query_params.get('concurso')
        if not concurso_id:
            return Response({'error': 'Concurso ID required'}, status=400)
        concurso = get_object_or_404(Concurso, id=concurso_id)
        postulacion = Postulacion.objects.filter(usuario=request.user, concurso=concurso).first()
        return Response(_readiness(postulacion, concurso))

    # --- ACTION: SUBMIT (borrador / requiere_subsanación -> enviada) ---
    @action(detail=False, methods=['post'])
    def submit_postulacion(self, request):
        """
        Submits the applicant's postulación (it was created in borrador when the
        concurso was picked), or re-submits it after a subsanación.
        """
        concurso_id = request.data.get('concurso_id')
        if not concurso_id:
            return Response({'error': 'Concurso ID is required'}, status=400)
        concurso = get_object_or_404(Concurso, id=concurso_id)

        with transaction.atomic():
            postulacion = (
                Postulacion.objects.select_for_update()
                .filter(usuario=request.user, concurso=concurso).first()
            )
            readiness = _readiness(postulacion, concurso)
            if not readiness['can_postulate']:
                return Response({'error': readiness['error']}, status=status.HTTP_400_BAD_REQUEST)

            es_reenvio = postulacion.estado == estados.REQUIERE_SUBSANACION
            postulacion.estado = estados.destino(estados.ENVIAR)
            postulacion.fecha_envio = timezone.now()
            _guardar_con_folio(postulacion)
            # The forms lock themselves: they are only editable while the postulación is.

            notificaciones.comprobante_envio(postulacion, es_reenvio)

            message = (
                'Correcciones enviadas exitosamente. Su postulación está nuevamente en revisión.'
                if es_reenvio else 'Postulación enviada exitosamente.'
            )
            return Response({
                'message': message,
                'postulacion_id': postulacion.id,
                'codigo_folio': postulacion.codigo_folio
            }, status=status.HTTP_200_OK)

    # --- ACTION: ADMIN EVALUATE (start review / declare admisible / declare no admisible) ---
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='evaluate')
    def evaluar_postulacion(self, request, pk=None):
        # Permission check: only inspectors can evaluate
        if not (request.user.is_superuser or getattr(request.user, 'is_inspector', False)):
            return Response({'error': 'No tiene permisos para evaluar postulaciones'}, status=403)
        postulacion = self.get_object()
        accion = request.data.get('accion')
        comentarios = (request.data.get('comentarios') or '').strip()

        # Correction requests have their own endpoint (solicitar-correccion)
        acciones_validas = (estados.INICIAR_REVISION, estados.DECLARAR_ADMISIBLE, estados.DECLARAR_NO_ADMISIBLE)
        if accion not in acciones_validas:
            return Response({'error': 'Acción no válida'}, status=400)

        estado_destino = estados.destino(accion)
        if not estados.puede(accion, postulacion.estado):
            return Response(
                {'error': f'No se puede {accion.replace("_", " ")} una postulación en estado '
                          f'"{estados.ETIQUETAS.get(postulacion.estado, postulacion.estado)}".'},
                status=400,
            )
        if accion == estados.DECLARAR_NO_ADMISIBLE and not comentarios:
            return Response({'error': 'Debe indicar el motivo de la no admisibilidad.'}, status=400)

        with transaction.atomic():
            postulacion.estado = estado_destino
            if accion == estados.DECLARAR_NO_ADMISIBLE:
                postulacion.comentarios_admin = comentarios
            if accion in estados.DICTAMENES:
                postulacion.evaluado_por = request.user
                postulacion.fecha_evaluacion = timezone.now()
            postulacion.save()

            if accion in estados.DICTAMENES:
                notificaciones.resultado(postulacion)
            logger.info(f"Postulacion {postulacion.id}: {accion} por {request.user.email}")
            return Response({'message': f'Postulación actualizada a: {postulacion.estado}'})

    # --- ACTION: ADMIN REQUEST CORRECTION (Granular) ---
    @action(detail=True, methods=['post'], url_path='solicitar-correccion')
    def solicitar_correccion(self, request, pk=None):
        # Permission check: only inspectors can request corrections
        if not (request.user.is_superuser or getattr(request.user, 'is_inspector', False)):
            return Response({'error': 'No tiene permisos para evaluar postulaciones'}, status=403)
        postulacion = self.get_object()

        if not estados.puede(estados.SOLICITAR_SUBSANACION, postulacion.estado):
            return Response({'error': 'No se puede solicitar corrección a una postulación en estado '
                                      f'"{estados.ETIQUETAS.get(postulacion.estado, postulacion.estado)}".'}, status=400)

        comentarios = request.data.get('comentarios', '')
        forms = {key: postulacion.formulario(key) for key in Postulacion.FORM_KEYS}

        try:
            observaciones = _parse_observaciones_campos(request.data.get('observaciones'), forms)
        except ValueError as e:
            return Response({'error': str(e)}, status=400)

        # A form with flagged fields is always unlocked; a form without them is
        # unlocked entirely only when the reviewer explicitly asks for it.
        unlock = {
            'form2a': bool(request.data.get('unlock_form2a', False)) or 'form2a' in observaciones,
            'form2b': bool(request.data.get('unlock_form2b', False)) or 'form2b' in observaciones,
        }

        try:
            with transaction.atomic():
                postulacion.estado = estados.destino(estados.SOLICITAR_SUBSANACION)
                postulacion.comentarios_admin = comentarios
                postulacion.observaciones_campos = observaciones
                postulacion.fecha_subsanacion = timezone.now()
                postulacion.evaluado_por = request.user
                postulacion.fecha_evaluacion = postulacion.fecha_subsanacion

                # UNLOCK: an unlocked form must be completed (sent) again before re-submitting
                for form_key, form in forms.items():
                    if not unlock[form_key]:
                        continue
                    if form is None:
                        logger.warning(f"{form_key} not found in database for Postulacion {pk}")
                        continue
                    postulacion.marcar_formulario(form_key, False)
                    logger.info(f"{form_key} unlocked for Postulacion {pk}")
                postulacion.save()

                notificaciones.subsanacion_solicitada(postulacion)

            return Response({'status': 'ok'})

        except Exception as e:
            logger.error(f"Error in solicitar_correccion: {e}", exc_info=True)
            return Response({'error': 'Error interno al procesar la solicitud de corrección.'}, status=500)


def _guardar_con_folio(postulacion, intentos=3):
    """
    Saves the postulación, assigning its folio the first time it's submitted.
    Two simultaneous submissions can compute the same folio; the unique
    constraint rejects one of them and it retries with the next number.
    """
    if postulacion.codigo_folio:
        postulacion.save()
        return
    for intento in range(intentos):
        postulacion.codigo_folio = Postulacion.generate_folio(postulacion.concurso)
        try:
            with transaction.atomic():
                postulacion.save()
            return
        except IntegrityError:
            postulacion.codigo_folio = None
            if intento == intentos - 1:
                raise


def _error_envio(postulacion, concurso):
    """Business rules for submitting (or re-submitting) a postulación. Returns an error message or None."""
    if postulacion is None:
        return 'Error: Debe completar ambos formularios antes de postular.'
    if not estados.puede(estados.ENVIAR, postulacion.estado):
        etiqueta = estados.ETIQUETAS.get(postulacion.estado, postulacion.estado)
        return f'Ya existe una postulación con estado: {etiqueta}. No se puede reenviar.'

    if postulacion.estado == estados.REQUIERE_SUBSANACION:
        if postulacion.subsanacion_expirada:
            return f'El plazo de {Postulacion.DIAS_LIMITE_SUBSANACION} días para subsanar la postulación ya venció.'
    elif not concurso.recibe_postulaciones:
        return 'El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo).'

    form2a, form2b = postulacion.formulario('form2a'), postulacion.formulario('form2b')
    if form2a is None or form2b is None:
        return 'Error: Debe completar ambos formularios antes de postular.'
    for nombre, form_key in (('F-2.A', 'form2a'), ('F-2.B', 'form2b')):
        if not postulacion.formulario_completado(form_key):
            return f'Debe enviar el formulario {nombre} antes de enviar la postulación.'
    error_montos = reglas.error_coincidencia_montos(form2a.paso4_data, form2b.paso7_data)
    if error_montos:
        return error_montos
    return None


def _readiness(postulacion, concurso):
    """What the applicant still needs before submitting; shared by check_readiness and submit."""
    error = _error_envio(postulacion, concurso)
    return {
        'postulacion_id': postulacion.id if postulacion else None,
        'form2a_ready': bool(postulacion and postulacion.formulario('form2a')),
        'form2b_ready': bool(postulacion and postulacion.formulario('form2b')),
        'form2a_completado': bool(postulacion and postulacion.form2a_completado),
        'form2b_completado': bool(postulacion and postulacion.form2b_completado),
        'already_postulated': bool(postulacion) and postulacion.estado not in estados.EDITABLES,
        'can_postulate': error is None,
        'error': error,
        'concurso_abierto': concurso.recibe_postulaciones,
    }


def _parse_observaciones_campos(raw, forms):
    """
    Validates the reviewer's flagged fields and stores a snapshot of each value.
    Input:  { "form2a": { "paso2": { "rut": "motivo" } } }
    Output: { "form2a": { "paso2": { "rut": { "motivo": "...", "valor_anterior": {...} } } } }
    """
    if not raw:
        return {}
    if not isinstance(raw, dict):
        raise ValueError('Formato de observaciones inválido.')

    result = {}
    for form_key, pasos in raw.items():
        if form_key not in FORM_PASOS or not isinstance(pasos, dict):
            raise ValueError('Formato de observaciones inválido.')
        form = forms.get(form_key)
        if form is None:
            raise ValueError(f'No existe el formulario {form_key} para esta postulación.')

        for paso, campos in pasos.items():
            if paso not in FORM_PASOS[form_key] or not isinstance(campos, dict):
                raise ValueError('Formato de observaciones inválido.')
            paso_data = getattr(form, f'{paso}_data') or {}

            for field, motivo in campos.items():
                if field not in paso_data:
                    raise ValueError(f'El campo "{field}" no existe en {paso}.')
                motivo = motivo or ''
                if not isinstance(motivo, str) or len(motivo) > 500:
                    raise ValueError('El motivo debe ser un texto de máximo 500 caracteres.')
                result.setdefault(form_key, {}).setdefault(paso, {})[field] = {
                    'motivo': motivo.strip(),
                    'valor_anterior': snapshot_campo(paso_data, field),
                }
    return result


# --- OTHER VIEWS ---

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def concursos_disponibles(request):
    user = request.user
    now = timezone.now()
    concursos_activos = Concurso.objects.filter(estado='activo', fecha_apertura__lte=now, fecha_cierre__gte=now)
    # A postulación still being edited (borrador / requiere_subsanación) keeps its concurso available
    concursos_aplicados = Postulacion.objects.filter(
        usuario=user
    ).exclude(estado__in=estados.EDITABLES).values_list('concurso_id', flat=True)
    concursos_disponibles = concursos_activos.exclude(
        id__in=concursos_aplicados
    )
    
    serializer = ConcursoSerializer(concursos_disponibles, many=True)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_stats(request):
    user = request.user
    if not (user.is_superuser or user.is_inspector or user.can_create_admins):
        return Response({'error': 'No autorizado'}, status=403)
    
    from django.db.models import Q
    # Drafts aren't submitted yet, so the reviewer's panel doesn't count them
    postulacion_stats = Postulacion.objects.exclude(estado=estados.BORRADOR).aggregate(
        total=Count('id'),
        pendientes=Count('id', filter=Q(estado=estados.ENVIADA)),
    )
    stats = {
        'totalConcursos': Concurso.objects.count(),
        'totalPostulaciones': postulacion_stats['total'],
        'postulacionesPendientes': postulacion_stats['pendientes'],
        'totalUsuarios': User.objects.count()
    }
    return Response(stats)