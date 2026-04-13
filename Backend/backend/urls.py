from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ConcursoViewSet, PostulacionViewSet, concursos_disponibles,admin_stats

router = DefaultRouter()
router.register(r'concursos', ConcursoViewSet, basename='concurso')
router.register(r'postulaciones', PostulacionViewSet, basename='postulacion')

urlpatterns = [
    path('', include(router.urls)),
    path('concursos-disponibles/', concursos_disponibles, name='concursos-disponibles'),
    path('admin/stats/', admin_stats, name='admin-stats'),
]