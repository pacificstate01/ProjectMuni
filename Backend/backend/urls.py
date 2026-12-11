from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ConcursoViewSet, PostulacionViewSet, concursos_disponibles, admin_stats
from .postulantes import lista_postulantes, detalle_postulante
from .analitica_personas import analitica_postulantes, analitica_revisores
from .demo import vencer_subsanacion
from .analytics import (
    analytics_dashboard,
    postulaciones_por_concurso,
    status_distribution,
    timeline,
    postulaciones_del_grafico,
    form_insights,
    export_csv,
    export_excel,
)

router = DefaultRouter()
router.register(r'concursos', ConcursoViewSet, basename='concurso')
router.register(r'postulaciones', PostulacionViewSet, basename='postulacion')

urlpatterns = [
    path('', include(router.urls)),
    path('concursos-disponibles/', concursos_disponibles, name='concursos-disponibles'),
    path('demo/vencer-subsanacion/', vencer_subsanacion, name='demo-vencer-subsanacion'),
    path('admin/stats/', admin_stats, name='admin-stats'),
    path('postulantes/', lista_postulantes, name='postulantes'),
    path('postulantes/<int:pk>/', detalle_postulante, name='postulante-detalle'),
    # Analytics endpoints
    path('analytics/dashboard/', analytics_dashboard, name='analytics-dashboard'),
    path('analytics/por-concurso/', postulaciones_por_concurso, name='analytics-por-concurso'),
    path('analytics/status/', status_distribution, name='analytics-status'),
    path('analytics/timeline/', timeline, name='analytics-timeline'),
    path('analytics/postulaciones/', postulaciones_del_grafico, name='analytics-postulaciones-grafico'),
    path('analytics/form-insights/', form_insights, name='analytics-form-insights'),
    path('analytics/postulantes/', analitica_postulantes, name='analytics-postulantes'),
    path('analytics/revisores/', analitica_revisores, name='analytics-revisores'),
    path('analytics/export/csv/', export_csv, name='analytics-export-csv'),
    path('analytics/export/excel/', export_excel, name='analytics-export-excel'),
]