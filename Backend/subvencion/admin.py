from django.contrib import admin
from .models import Form2ASubmission, Form2BSubmission

@admin.register(Form2ASubmission)
class Form2ASubmissionAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'estado', 'fecha_creacion', 'fecha_envio']
    list_filter = ['estado', 'fecha_creacion']
    search_fields = ['user__email', 'user__primer_nombre', 'user__primer_apellido']

@admin.register(Form2BSubmission)
class Form2BSubmissionAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'estado', 'fecha_creacion', 'fecha_envio']
    list_filter = ['estado', 'fecha_creacion']
    search_fields = ['user__email', 'user__primer_nombre', 'user__primer_apellido']