from django.contrib import admin
from django.urls import path, include
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from django.conf import settings             
from django.conf.urls.static import static

urlpatterns = [
    path('gestion-interna-muni/', admin.site.urls),
    path('api/', include('backend.urls')),
    path('api/auth/', include('users.urls')),
    path('api/subvencion/', include('subvencion.urls')),
]

# Serve media files.
# In production with USE_MINIO=True, files are served directly from MinIO/S3.
# This fallback ensures locally-stored files are still accessible.
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)