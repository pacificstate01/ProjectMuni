from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'form2a', views.Form2AViewSet, basename='form2a')
router.register(r'form2b', views.Form2BViewSet, basename='form2b')

urlpatterns = [
    path('', include(router.urls)),
]