
from django.contrib import admin
from django.urls import path, include
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth import get_user_model

# Temporary views for missing endpoints
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def temp_concursos_list(request):
    """Temporary endpoint - returns empty array"""
    return Response([])

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def temp_postulaciones_list(request):
    """Temporary endpoint - returns empty array"""
    return Response([])

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def temp_admin_stats(request):
    """Temporary stats endpoint"""
    User = get_user_model()
    stats = {
        'totalConcursos': 0,
        'totalPostulaciones': 0,
        'postulacionesPendientes': 0,
        'totalUsuarios': User.objects.count()
    }
    return Response(stats)
urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('users.urls')),
    path('api/concursos/', temp_concursos_list, name='concursos-list'),
    path('api/postulaciones/', temp_postulaciones_list, name='postulaciones-list'),
    path('api/admin/stats/', temp_admin_stats, name='admin-stats'),
    path('api/subvencion/', include('subvencion.urls')),
]
