from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('gestion-interna-muni/', admin.site.urls),
    path('api/', include('backend.urls')),
    path('api/auth/', include('users.urls')),
    path('api/subvencion/', include('subvencion.urls')),
]

# Uploaded files are never served publicly: they're streamed by
# subvencion.archivos.servir_archivo through signed, expiring URLs.
