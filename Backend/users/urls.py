from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path('token/', views.ThrottledTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('logout/', views.logout, name='logout'),
    path('password-reset/', views.password_reset_request, name='password_reset'),
    path('password-reset/confirm/', views.password_reset_confirm, name='password_reset_confirm'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('register/', views.register_user, name='register'),
    path('register/disponibilidad/', views.disponibilidad_registro, name='disponibilidad_registro'),
    path('user/me/', views.get_current_user, name='get_current_user'),
    path('user/update/', views.update_user_profile, name='update_user'),
    path('user/change-password/', views.change_password, name='change_password'),
    path('admin/login/', views.admin_login, name='admin_login'),
    path('inspectors/create/', views.create_inspector, name='create_inspector'),
    path('inspectors/list/', views.list_inspectors, name='list_inspectors'),
    path('inspectors/<int:inspector_id>/toggle-status/', views.toggle_inspector_status, name='toggle_inspector_status'),
    path('inspectors/<int:inspector_id>/perfil/', views.inspector_perfil, name='inspector_perfil'),
    path('inspectors/<int:inspector_id>/postulaciones/', views.inspector_postulaciones,
         name='inspector_postulaciones'),
]