import logging
from rest_framework import viewsets, status, filters, permissions
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from django.core.exceptions import ObjectDoesNotExist
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction
from django.db.models import Count, Subquery, OuterRef
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404

# Models & Serializers
from .serializers import ConcursoSerializer, PostulacionSerializer
from .models import Concurso, Postulacion
from subvencion.models import Form2ASubmission, Form2BSubmission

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

    def get_queryset(self):
        user = self.request.user
        base = Concurso.objects.annotate(
            _total_postulaciones=Count('postulaciones')
        ).order_by('-fecha_creacion')
        if user.is_superuser or user.can_create_admins or getattr(user, 'is_inspector', False):
            return base.all()
        return base.filter(estado='activo')

class PostulacionViewSet(viewsets.ModelViewSet):
    serializer_class = PostulacionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['estado', 'concurso', 'form2a_completado', 'form2b_completado']
    
    def get_queryset(self):
        user = self.request.user
        
        # Base queryset with Subquery annotations to avoid N+1 in serializer
        qs = Postulacion.objects.select_related('usuario', 'concurso').annotate(
            _form2a_id=Subquery(
                Form2ASubmission.objects.filter(
                    user=OuterRef('usuario'),
                    concurso=OuterRef('concurso')
                ).order_by('-id').values('id')[:1]
            ),
            _form2b_id=Subquery(
                Form2BSubmission.objects.filter(
                    user=OuterRef('usuario'),
                    concurso=OuterRef('concurso')
                ).order_by('-id').values('id')[:1]
            ),
        )

        # Allow Superusers, Jefes, and Inspectors to see ALL postulaciones including drafts
        if user.is_superuser or user.can_create_admins or user.is_inspector:
            return qs  # Show everything, including borradores
            
        # Regular users only see their own
        return qs.filter(usuario=user)

    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)

    # --- ACTION: CHECK READINESS ---
    @action(detail=False, methods=['get'])
    def check_readiness(self, request):
        concurso_id = request.query_params.get('concurso')
        if not concurso_id:
            return Response({'error': 'Concurso ID required'}, status=400)

        user = request.user

        # 1. Check if Forms Exist
        has_form2a = Form2ASubmission.objects.filter(user=user, concurso_id=concurso_id).exists()
        has_form2b = Form2BSubmission.objects.filter(user=user, concurso_id=concurso_id).exists()

        # 2. Check if already postulated
        existing_postulacion = Postulacion.objects.filter(
            usuario=user, 
            concurso_id=concurso_id
        ).first()

        already_postulated = False
        can_postulate = False

        if existing_postulacion:
            # If it is 'subsanacion', they ARE allowed to postulate again (Re-submit)
            if existing_postulacion.estado == 'subsanacion':
                already_postulated = False # Logic tweak to allow button enablement
                can_postulate = True
            else:
                already_postulated = True
        else:
            if has_form2a and has_form2b:
                can_postulate = True

        return Response({
            'form2a_ready': has_form2a,
            'form2b_ready': has_form2b,
            'already_postulated': already_postulated,
            'can_postulate': can_postulate
        })

    # --- ACTION: SUBMIT (CREATE OR UPDATE) ---
    @action(detail=False, methods=['post'])
    def submit_postulacion(self, request):
        """
        Handles both NEW submissions and CORRECTION (Subsanacion) re-submissions.
        """
        concurso_id = request.data.get('concurso_id')
        user = request.user

        if not concurso_id:
            return Response({'error': 'Concurso ID is required'}, status=400)

        with transaction.atomic():
            # A. Check Forms exist
            try:
                form2a = Form2ASubmission.objects.get(user=user, concurso_id=concurso_id)
                form2b = Form2BSubmission.objects.get(user=user, concurso_id=concurso_id)
            except (Form2ASubmission.DoesNotExist, Form2BSubmission.DoesNotExist):
                return Response(
                    {'error': 'Error: Debe completar ambos formularios antes de postular.'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            # B. Check for Existing Postulation
            existing_postulacion = Postulacion.objects.filter(usuario=user, concurso_id=concurso_id).first()

            if existing_postulacion:
                # SCENARIO 1: RE-SUBMISSION (CORRECTION)
                if existing_postulacion.estado == 'subsanacion' or existing_postulacion.estado == 'borrador':
                    # Update existing record
                    postulacion = existing_postulacion
                    postulacion.estado = 'enviada' # Send back to admin
                    postulacion.fecha_envio = timezone.now()
                    postulacion.save()
                    message = 'Correcciones enviadas exitosamente. Su postulación está nuevamente en revisión.'
                else:
                    # SCENARIO 2: BLOCKED
                    return Response(
                        {'error': f'Ya existe una postulación con estado: {existing_postulacion.estado}. No se puede reenviar.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            else:
                # SCENARIO 3: NEW SUBMISSION
                concurso = get_object_or_404(Concurso, id=concurso_id)
                
                # Generate unique folio code
                codigo_folio = Postulacion.generate_folio(concurso)
                
                postulacion = Postulacion.objects.create(
                    usuario=user,
                    concurso=concurso,
                    estado='enviada',
                    codigo_folio=codigo_folio,
                    fecha_envio=timezone.now(),
                    form2a_completado=True,
                    form2b_completado=True,
                    form2a_fecha_completado=timezone.now(),
                    form2b_fecha_completado=timezone.now()
                )
                message = 'Postulación enviada exitosamente.'

            # C. LOCK THE FORMS
            # Regardless of create or update, we ensure forms are locked now.
            form2a.estado = 'enviada'
            form2a.fecha_envio = timezone.now()
            form2a.save()

            form2b.estado = 'enviada'
            form2b.fecha_envio = timezone.now()
            form2b.save()

            return Response({
                'message': message,
                'postulacion_id': postulacion.id,
                'codigo_folio': postulacion.codigo_folio
            }, status=status.HTTP_200_OK)

    # --- ACTION: ADMIN EVALUATE (Legacy / Simple) ---
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='evaluate')
    def evaluar_postulacion(self, request, pk=None):
        # Permission check: only inspectors can evaluate
        if not (request.user.is_superuser or getattr(request.user, 'is_inspector', False)):
            return Response({'error': 'No tiene permisos para evaluar postulaciones'}, status=403)
        postulacion = self.get_object()
        accion = request.data.get('accion')
        comentarios = request.data.get('comentarios', '')

        if not accion:
            return Response({'error': 'Acción requerida'}, status=400)

        with transaction.atomic():
            # 1. FIND THE FORMS SAFELY
            # We look for forms belonging to this User for this Concurso
            form2a = Form2ASubmission.objects.filter(user=postulacion.usuario, concurso=postulacion.concurso).first()
            form2b = Form2BSubmission.objects.filter(user=postulacion.usuario, concurso=postulacion.concurso).first()

            # 2. APPLY LOGIC
            if accion == 'aprobar':
                postulacion.estado = 'aprobada' 
                if form2a: form2a.estado = 'aprobada'
                if form2b: form2b.estado = 'aprobada'

            elif accion == 'rechazar':
                postulacion.estado = 'rechazada'
                postulacion.comentarios_admin = comentarios
                
                if form2a: form2a.estado = 'rechazada'
                if form2b: form2b.estado = 'rechazada'

            elif accion == 'iniciar_revision':
                postulacion.estado = 'revisando'
                if form2a: form2a.estado = 'revisando'
                if form2b: form2b.estado = 'revisando'

            else:
                return Response({'error': 'Acción no válida'}, status=400)

            # 3. SAVE EVERYTHING
            postulacion.save()
            if form2a: form2a.save()
            if form2b: form2b.save()

            return Response({'message': f'Postulación actualizada a: {postulacion.estado}'})

    # --- ACTION: ADMIN REQUEST CORRECTION (Granular) ---
    @action(detail=True, methods=['post'], url_path='solicitar-correccion')
    def solicitar_correccion(self, request, pk=None):
        postulacion = self.get_object()
        
        unlock_f2a = request.data.get('unlock_form2a', False)
        unlock_f2b = request.data.get('unlock_form2b', False)
        comentarios = request.data.get('comentarios', '')

        try:
            with transaction.atomic():
                # 1. Update Parent Postulacion
                postulacion.estado = 'subsanacion'
                postulacion.comentarios_admin = comentarios
                postulacion.fecha_subsanacion = timezone.now()
                postulacion.save()

                # 2. Update Form 2A
                if unlock_f2a:
                    try:
                        # FIX: Explicitly query the form using User + Concurso
                        f2a = Form2ASubmission.objects.get(
                            user=postulacion.usuario, 
                            concurso=postulacion.concurso
                        )
                        f2a.estado = 'subsanacion' # UNLOCK
                        f2a.save()
                        logger.info(f"Form 2A unlocked for Postulacion {pk}")
                    except Form2ASubmission.DoesNotExist:
                        logger.warning("Form 2A not found in database for this user/concurso")

                # 3. Update Form 2B
                if unlock_f2b:
                    try:
                        # FIX: Explicitly query the form using User + Concurso
                        f2b = Form2BSubmission.objects.get(
                            user=postulacion.usuario, 
                            concurso=postulacion.concurso
                        )
                        f2b.estado = 'subsanacion' # UNLOCK
                        f2b.save()
                        logger.info(f"Form 2B unlocked for Postulacion {pk}")
                    except Form2BSubmission.DoesNotExist:
                        logger.warning("Form 2B not found in database for this user/concurso")

            return Response({'status': 'ok'})

        except Exception as e:
            logger.error(f"Error in solicitar_correccion: {e}", exc_info=True)
            return Response({'error': 'Error interno al procesar la solicitud de corrección.'}, status=500)


# --- OTHER VIEWS ---

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def concursos_disponibles(request):
    user = request.user
    concursos_activos = Concurso.objects.filter(estado='activo')
    concursos_aplicados = Postulacion.objects.filter(
        usuario=user
    ).exclude(estado='subsanacion').values_list('concurso_id', flat=True)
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
    postulacion_stats = Postulacion.objects.aggregate(
        total=Count('id'),
        pendientes=Count('id', filter=Q(estado='enviada')),
    )
    stats = {
        'totalConcursos': Concurso.objects.count(),
        'totalPostulaciones': postulacion_stats['total'],
        'postulacionesPendientes': postulacion_stats['pendientes'],
        'totalUsuarios': User.objects.count()
    }
    return Response(stats)