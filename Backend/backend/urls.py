from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ConcursoViewSet, PostulacionViewSet, concursos_disponibles,admin_stats

router = DefaultRouter()
router.register(r'concursos', ConcursoViewSet, basename='concurso')
router.register(r'postulaciones', PostulacionViewSet, basename='postulacion')

urlpatterns = [
    path('token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('', include(router.urls)),
    path('concursos-disponibles/', concursos_disponibles, name='concursos-disponibles'),
    path('admin/stats/', admin_stats, name='admin-stats'),
]