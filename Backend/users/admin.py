# users/admin.py
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import CustomUser

@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    # What shows in the main list view
    list_display = ('email', 'primer_nombre', 'primer_apellido', 'person_type', 'is_active', 'date_joined')
    list_filter = ('person_type', 'identification_type', 'is_active', 'is_staff')
    search_fields = ('email', 'primer_nombre', 'primer_apellido', 'razon_social', 'rut_completo')
    ordering = ('-date_joined',)
    
    # Fields shown when editing a user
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
    
    # Fields shown when creating a user
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'password1', 'password2', 'primer_nombre', 'primer_apellido'),
        }),
    )