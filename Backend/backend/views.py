# backend/views.py
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from .models import Concurso, Postulacion
from .serializers import ConcursoSerializer, PostulacionSerializer
from django.contrib.auth import get_user_model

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
        
  
        if user.is_superuser or (hasattr(user, 'can_create_admins') and user.can_create_admins):
            return Postulacion.objects.all()
        

        return Postulacion.objects.filter(usuario=user)
    
    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)
    
    @action(detail=True, methods=['post'])
    def completar_form2a(self, request, pk=None):
        postulacion = self.get_object()
        postulacion.form2a_completado = True
        postulacion.form2a_fecha_completado = timezone.now()
        postulacion.save()
        return Response({'status': 'Form 2A completado'})
    
    @action(detail=True, methods=['post'])
    def completar_form2b(self, request, pk=None):
        postulacion = self.get_object()
        postulacion.form2b_completado = True
        postulacion.form2b_fecha_completado = timezone.now()
        postulacion.save()
        return Response({'status': 'Form 2B completado'})
    
    @action(detail=True, methods=['post'])
    def enviar(self, request, pk=None):
        postulacion = self.get_object()
        if postulacion.enviar():
            return Response({'status': 'Postulación enviada'})
        return Response(
            {'error': 'No se puede enviar. Complete ambos formularios primero.'},
            status=status.HTTP_400_BAD_REQUEST
        )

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
    # Only allow admin users
    user = request.user
    if not (user.is_superuser or (hasattr(user, 'can_create_admins') and user.can_create_admins)):
        return Response({'error': 'Unauthorized'}, status=403)
    
    stats = {
        'totalConcursos': Concurso.objects.count(),
        'totalPostulaciones': Postulacion.objects.count(),
        'postulacionesPendientes': Postulacion.objects.filter(estado='enviada').count(),
        'totalUsuarios': User.objects.count()
    }
    return Response(stats)