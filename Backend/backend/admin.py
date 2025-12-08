# backend/admin.py
from django.contrib import admin
from .models import Concurso, Postulacion  # Add Postulacion

@admin.register(Concurso)
class ConcursoAdmin(admin.ModelAdmin):
    list_display = ('nombre', 'fondo', 'estado', 'fecha_apertura', 'fecha_cierre', 'creado_por', 'total_postulaciones')
    list_filter = ('estado', 'fondo', 'fecha_creacion')
    search_fields = ('nombre', 'descripcion', 'creado_por__email')
    date_hierarchy = 'fecha_creacion'
    readonly_fields = ('fecha_creacion', 'fecha_actualizacion', 'total_postulaciones')
    
    fieldsets = (
        ('Información Básica', {
            'fields': ('nombre', 'descripcion', 'fondo', 'estado')
        }),
        ('Fechas', {
            'fields': ('fecha_apertura', 'fecha_cierre')
        }),
        ('Auditoría', {
            'fields': ('creado_por', 'fecha_creacion', 'fecha_actualizacion')
        }),
    )

@admin.register(Postulacion)
class PostulacionAdmin(admin.ModelAdmin):
    list_display = ('usuario', 'concurso', 'estado', 'completa', 'fecha_creacion')
    list_filter = ('estado', 'concurso', 'form2a_completado', 'form2b_completado')
    search_fields = ('usuario__email', 'concurso__nombre')
    readonly_fields = ('fecha_creacion', 'fecha_actualizacion', 'fecha_envio')
    
    fieldsets = (
        ('Información Básica', {
            'fields': ('concurso', 'usuario', 'estado')
        }),
        ('Formularios', {
            'fields': ('form2a_completado', 'form2b_completado', 
                      'form2a_fecha_completado', 'form2b_fecha_completado')
        }),
        ('Evaluación', {
            'fields': ('puntaje', 'nota_inspector')
        }),
        ('Auditoría', {
            'fields': ('fecha_creacion', 'fecha_actualizacion', 'fecha_envio')
        }),
    )