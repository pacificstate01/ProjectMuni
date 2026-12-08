from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.db import transaction

from . import auditoria
from .models import CustomUser, RegistroCuentaPersonal


@admin.register(RegistroCuentaPersonal)
class RegistroCuentaPersonalAdmin(admin.ModelAdmin):
    """Read-only: the audit trail is never edited or deleted by hand."""
    list_display = ('fecha', 'accion', 'cuenta_descripcion', 'rol', 'actor_descripcion')
    list_filter = ('accion', 'rol')
    search_fields = ('cuenta_descripcion', 'actor_descripcion')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    def save_model(self, request, obj, form, change):
        # Enabling or disabling a staff account here is recorded like in the panel
        with transaction.atomic():
            super().save_model(request, obj, form, change)
            if change and obj.is_inspector and 'is_active' in form.changed_data:
                auditoria.registrar(
                    RegistroCuentaPersonal.ACTIVADA if obj.is_active else RegistroCuentaPersonal.DESHABILITADA,
                    obj, actor=request.user)

    list_display = ('email', 'primer_nombre', 'primer_apellido', 'person_type', 'is_active', 'date_joined')
    list_filter = ('person_type', 'identification_type', 'is_active', 'is_staff')
    search_fields = ('email', 'primer_nombre', 'primer_apellido', 'razon_social', 'rut_completo')
    ordering = ('-date_joined',)
    
    fieldsets = (
        (None, {'fields': ('username', 'password')}),
        ('Información Personal', {'fields': (
            'primer_nombre', 'segundo_nombre', 
            'primer_apellido', 'segundo_apellido',
            'email'
        )}),
        ('Tipo de Identificación', {'fields': (
            'person_type', 'identification_type',
            'rut', 'rut_verificador', 'rut_completo', 'passport',
            'razon_social'
        )}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Important dates', {'fields': ('last_login', 'date_joined')}),
    )
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'password1', 'password2', 'primer_nombre', 'primer_apellido'),
        }),
    )