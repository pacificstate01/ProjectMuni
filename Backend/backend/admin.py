# backend/admin.py
from django.contrib import admin
from .models import Concurso, Postulacion  

@admin.register(Concurso)
class ConcursoAdmin(admin.ModelAdmin):
    list_display = ('nombre', 'tipo', 'estado', 'fecha_apertura', 'fecha_cierre', 'creado_por', 'total_postulaciones')
    list_filter = ('estado', 'tipo', 'fecha_creacion')
    search_fields = ('nombre', 'descripcion', 'creado_por__email')
    date_hierarchy = 'fecha_creacion'
    readonly_fields = ('fecha_creacion', 'fecha_actualizacion', 'total_postulaciones')
    
    fieldsets = (
        ('Información Básica', {
            'fields': ('nombre', 'descripcion', 'fondo', 'tipo', 'estado')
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
    list_display = ('usuario', 'concurso', 'codigo_folio', 'estado', 'completa', 'fecha_creacion')
    list_filter = ('estado', 'concurso', 'form2a_completado', 'form2b_completado')
    search_fields = ('usuario__email', 'concurso__nombre', 'codigo_folio')
    readonly_fields = ('fecha_creacion', 'fecha_actualizacion', 'fecha_envio', 'codigo_folio')
    
    fieldsets = (
        ('Información Básica', {
            'fields': ('concurso', 'usuario', 'estado', 'codigo_folio')
        }),
        ('Formularios', {
            'fields': ('form2a_completado', 'form2b_completado', 
            'form2a_fecha_completado', 'form2b_fecha_completado')
        }),
        ('Subsanación', {
            'fields': ('comentarios_admin', 'fecha_subsanacion'),
            'classes': ('collapse',),
        }),
        ('Auditoría', {
            'fields': ('fecha_creacion', 'fecha_actualizacion', 'fecha_envio')
        }),
    )