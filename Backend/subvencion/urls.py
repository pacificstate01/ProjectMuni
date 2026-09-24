from django.urls import path, re_path, include
from rest_framework.routers import DefaultRouter
from . import views, archivos

router = DefaultRouter()
router.register(r'form2a', views.Form2AViewSet, basename='form2a')
router.register(r'form2b', views.Form2BViewSet, basename='form2b')

urlpatterns = [
    re_path(r'^archivos/(?P<ts>[A-Za-z0-9]+)/(?P<sig>[A-Za-z0-9_\-]+)/(?P<path>uploads/.+)$',
            archivos.servir_archivo, name='servir_archivo'),
    path('', include(router.urls)),
]