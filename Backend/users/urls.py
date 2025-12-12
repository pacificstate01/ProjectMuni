from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views

urlpatterns = [
    path('token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('register/', views.register_user, name='register'),
    path('user/me/', views.get_current_user, name='get_current_user'),
    path('user/update/', views.update_user_profile, name='update_user'),
    path('user/change-password/', views.change_password, name='change_password'),
    path('admin/login/', views.admin_login, name='admin_login'),
    path('inspectors/create/', views.create_inspector, name='create_inspector'),
    path('inspectors/list/', views.list_inspectors, name='list_inspectors'),
    path('inspectors/<int:inspector_id>/toggle-status/', views.toggle_inspector_status, name='toggle_inspector_status'),
]