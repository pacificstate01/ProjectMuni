from rest_framework import viewsets, status, filters, permissions
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from . serializers import ConcursoSerializer,PostulacionSerializer
from .models import Concurso, Postulacion
from subvencion.models import Form2ASubmission, Form2BSubmission
User = get_user_model()

class ConcursoViewSet(viewsets.ModelViewSet):
    queryset = Concurso.objects.all()
    serializer_class = ConcursoSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['estado', 'fondo']
    search_fields = ['nombre', 'descripcion']
    ordering_fields = ['fecha_creacion', 'fecha_apertura', 'fecha_cierre']
    
    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Concurso.objects.all()
        if hasattr(user, 'can_create_admins') and user.can_create_admins:
            return Concurso.objects.all()
        return Concurso.objects.filter(estado='activo')

class PostulacionViewSet(viewsets.ModelViewSet):
    serializer_class = PostulacionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['estado', 'concurso', 'form2a_completado', 'form2b_completado']
    
    def get_queryset(self):
        user = self.request.user
        
        # FIX: Allow Superusers, Jefes (can_create_admins), AND regular Inspectors
        if user.is_superuser or (hasattr(user, 'can_create_admins') and user.can_create_admins) or getattr(user, 'is_inspector', False):
            return Postulacion.objects.all()
            
        # Regular users only see their own
        return Postulacion.objects.filter(usuario=user)

    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)

    # --- NEW LOGIC STARTS HERE ---

    @action(detail=False, methods=['get'])
    def check_readiness(self, request):
        """
        Frontend calls this to decide if 'Postular' button is enabled.
        URL: /api/postulaciones/check_readiness/?concurso=1
        """
        concurso_id = request.query_params.get('concurso')
        if not concurso_id:
            return Response({'error': 'Concurso ID required'}, status=400)

        user = request.user

        # 1. Check if Forms Exist
        has_form2a = Form2ASubmission.objects.filter(user=user, concurso_id=concurso_id).exists()
        has_form2b = Form2BSubmission.objects.filter(user=user, concurso_id=concurso_id).exists()

        # 2. Check if already postulated
        # We also check if it's NOT in 'subsanacion' mode (if you implement that later)
        existing_postulacion = Postulacion.objects.filter(
            usuario=user, 
            concurso_id=concurso_id
        ).first()

        already_postulated = False
        can_postulate = False

        if existing_postulacion:
            # If rejected or withdrawn, maybe they can't postulate. 
            # If active, they certainly can't.
            already_postulated = True
        else:
            # If no postulation exists, they can postulate IF forms are ready
            if has_form2a and has_form2b:
                can_postulate = True

        return Response({
            'form2a_ready': has_form2a,
            'form2b_ready': has_form2b,
            'already_postulated': already_postulated,
            'can_postulate': can_postulate
        })

    @action(detail=False, methods=['post'])
    def submit_postulacion(self, request):
        """
        The 'Checkout' Action.
        Creates Postulacion AND Freezes Forms.
        """
        concurso_id = request.data.get('concurso_id')
        user = request.user

        if not concurso_id:
            return Response({'error': 'Concurso ID is required'}, status=400)

        # Atomic Transaction: All or Nothing
        with transaction.atomic():
            # A. Security Check: Are forms really there?
            try:
                form2a = Form2ASubmission.objects.get(user=user, concurso_id=concurso_id)
                form2b = Form2BSubmission.objects.get(user=user, concurso_id=concurso_id)
            except (Form2ASubmission.DoesNotExist, Form2BSubmission.DoesNotExist):
                return Response(
                    {'error': 'Error: Debe completar ambos formularios antes de postular.'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            # B. Prevent Double Postulation
            if Postulacion.objects.filter(usuario=user, concurso_id=concurso_id).exists():
                return Response(
                    {'error': 'Ya has enviado una postulación para este concurso.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # C. Create Postulacion
            concurso = get_object_or_404(Concurso, id=concurso_id)
            
            postulacion = Postulacion.objects.create(
                usuario=user,
                concurso=concurso,
                estado='enviada', # Initial state for Admin Review
                fecha_envio=timezone.now(),
                form2a_completado=True,
                form2b_completado=True,
                form2a_fecha_completado=timezone.now(),
                form2b_fecha_completado=timezone.now()
            )

            # D. FREEZE THE FORMS (Change status to 'enviada')
            # This triggers the lock in your Form ViewSets
            form2a.estado = 'enviada'
            form2a.fecha_envio = timezone.now()
            form2a.save()

            form2b.estado = 'enviada'
            form2b.fecha_envio = timezone.now()
            form2b.save()

            return Response({
                'message': 'Postulación enviada exitosamente. Sus formularios han sido bloqueados para revisión.',
                'postulacion_id': postulacion.id
            }, status=status.HTTP_201_CREATED)
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAdminUser])
    def evaluar_postulacion(self, request, pk=None):
        """
        Admin Endpoint to Approve, Reject, or Request Correction.
        Payload: { "accion": "aprobar" | "rechazar" | "subsanar", "comentarios": "..." }
        """
        postulacion = self.get_object()
        accion = request.data.get('accion')
        comentarios = request.data.get('comentarios', '')

        if not accion:
            return Response({'error': 'Acción requerida'}, status=400)

        # Atomic because we update Postulacion AND Forms
        with transaction.atomic():
            # fetch forms
            form2a = Form2ASubmission.objects.get(user=postulacion.usuario, concurso=postulacion.concurso)
            form2b = Form2BSubmission.objects.get(user=postulacion.usuario, concurso=postulacion.concurso)

            if accion == 'aprobar':
                new_status = 'aprobada'
                postulacion.estado = new_status
                # Forms remain locked as 'aprobada'
                form2a.estado = 'aprobada'
                form2b.estado = 'aprobada'

            elif accion == 'rechazar':
                new_status = 'rechazada'
                postulacion.estado = new_status
                # Forms locked as 'rechazada'
                form2a.estado = 'rechazada'
                form2b.estado = 'rechazada'

            elif accion == 'subsanar':
                # THE LOOP: Unlock forms for the user
                new_status = 'subsanacion' # Or 'borrador' depending on your pref
                postulacion.estado = 'borrador' # Set back to draft so they can click "Postular" again
                
                # Unlock forms so perform_update allows edits
                form2a.estado = 'subsanacion' 
                form2b.estado = 'subsanacion'
                
                # Optional: Save admin comments to the form so user sees them
                form2a.comentarios_evaluacion = comentarios
                form2b.comentarios_evaluacion = comentarios

            else:
                return Response({'error': 'Acción no válida'}, status=400)

            # Save everything
            postulacion.save()
            form2a.save()
            form2b.save()

            return Response({'message': f'Postulación actualizada a: {new_status}'})




@api_view(['GET'])
@permission_classes([IsAuthenticated])
def concursos_disponibles(request):

    user = request.user
    concursos_activos = Concurso.objects.filter(estado='activo')
    concursos_aplicados = Postulacion.objects.filter(
        usuario=user
    ).values_list('concurso_id', flat=True)
    concursos_disponibles = concursos_activos.exclude(
        id__in=concursos_aplicados
    )
    
    serializer = ConcursoSerializer(concursos_disponibles, many=True)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_stats(request):
    user = request.user
    if not (user.is_superuser or user.is_staff or hasattr(user, 'can_create_admins') or user.can_create_admins):
        return Response({'error': 'Unauthorized'}, status=403)
    
    stats = {
        'totalConcursos': Concurso.objects.count(),
        'totalPostulaciones': Postulacion.objects.count(),
        'postulacionesPendientes': Postulacion.objects.filter(estado='enviada').count(),
        'totalUsuarios': User.objects.count()
    }
    return Response(stats)