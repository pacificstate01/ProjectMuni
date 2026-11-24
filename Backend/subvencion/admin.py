from django.contrib import admin
from .models import Form2ASubmission, Form2BSubmission


class FormularioAdmin(admin.ModelAdmin):
    """State and applicant come from the postulación the form belongs to."""
    list_display = ['id', 'postulacion', 'usuario', 'estado_postulacion', 'fecha_creacion', 'fecha_actualizacion']
    list_filter = ['postulacion__estado', 'fecha_creacion']
    list_select_related = ['postulacion__usuario', 'postulacion__concurso']
    search_fields = [
        'postulacion__usuario__email', 'postulacion__usuario__primer_nombre',
        'postulacion__usuario__primer_apellido', 'postulacion__codigo_folio',
    ]
    raw_id_fields = ['postulacion']

    @admin.display(description='Usuario', ordering='postulacion__usuario__email')
    def usuario(self, obj):
        return obj.postulacion.usuario

    @admin.display(description='Estado', ordering='postulacion__estado')
    def estado_postulacion(self, obj):
        return obj.postulacion.get_estado_display()


@admin.register(Form2ASubmission)
class Form2ASubmissionAdmin(FormularioAdmin):
    pass


@admin.register(Form2BSubmission)
class Form2BSubmissionAdmin(FormularioAdmin):
    pass
