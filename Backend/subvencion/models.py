from django.db import models
from django.conf import settings
from backend.models import Concurso,Postulacion  
from django.utils import timezone

class Form2ASubmission(models.Model):
    ESTADOS = (
        ('borrador', 'Borrador'),
        ('enviada', 'Enviada'),
        ('revisando', 'En Revisión'),
        ('subsanacion', 'Periodo de Subsanación'),
        ('aprobada', 'Aprobada'),
        ('rechazada', 'Rechazada'),
    )
    
    id = models.AutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    
    concurso = models.ForeignKey(
        Concurso,
        on_delete=models.CASCADE,
        related_name='form2a_submissions',
        null=True,  # Allow null for existing data
        blank=True
    )

    paso1_data = models.JSONField(default=dict)  
    paso2_data = models.JSONField(default=dict)  
    paso3_data = models.JSONField(default=dict)  
    paso4_data = models.JSONField(default=dict)  
    paso5_data = models.JSONField(default=dict)  
    paso6_data = models.JSONField(default=dict)  
    
    estado = models.CharField(max_length=20, choices=ESTADOS, default='borrador')
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    fecha_envio = models.DateTimeField(null=True, blank=True)
    
    comentarios_evaluacion = models.TextField(blank=True)
    evaluado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True,
        related_name='form2a_evaluaciones'
    )
    fecha_evaluacion = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ['user', 'concurso']
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f"Form2A-{self.id} - {self.user} - {self.estado}"


class Form2BSubmission(models.Model):
    ESTADOS = (
        ('borrador', 'Borrador'),
        ('enviada', 'Enviada'),
        ('revisando', 'En Revisión'),
        ('subsanacion', 'Periodo de Subsanación'),
        ('aprobada', 'Aprobada'),
        ('rechazada', 'Rechazada'),
    )
    
    id = models.AutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    
    #Link to Concurso
    concurso = models.ForeignKey(
        Concurso,
        on_delete=models.CASCADE,
        related_name='form2b_submissions',
        null=True, 
        blank=True
    )
    
    # Form data for Form2B 
    paso1_data = models.JSONField(default=dict)
    paso2_data = models.JSONField(default=dict)
    paso3_data = models.JSONField(default=dict)
    paso4_data = models.JSONField(default=dict)
    paso5_data = models.JSONField(default=dict)
    paso6_data = models.JSONField(default=dict)
    paso7_data = models.JSONField(default=dict)
    
    estado = models.CharField(max_length=20, choices=ESTADOS, default='borrador')
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    fecha_envio = models.DateTimeField(null=True, blank=True)
    
    comentarios_evaluacion = models.TextField(blank=True)
    evaluado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True,
        related_name='form2b_evaluaciones'
    )
    fecha_evaluacion = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ['user', 'concurso']
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f"Form2B-{self.id} - {self.user} - {self.estado}"


class DocumentoAdjunto(models.Model):
    """
    Guarda los archivos físicos (PDF, JPG, etc.) asociados a una Postulación.
    Apto para almacenamiento local o S3/MinIO a través de django-storages.
    """
    postulacion = models.ForeignKey(
        Postulacion, 
        on_delete=models.CASCADE, 
        related_name='documentos'
    )
    archivo = models.FileField(upload_to='documentos_postulacion/%Y/%m/')
    # nombre_campo permite identificar a qué requisito pertenece (ej: 'certificado_directorio')
    nombre_campo = models.CharField(max_length=100)
    fecha_subida = models.DateTimeField(auto_now_add=True)
    tamano_bytes = models.BigIntegerField(null=True, blank=True)
    
    class Meta:
        ordering = ['-fecha_subida']
        
    def __str__(self):
        return f"Doc {self.nombre_campo} - Postulacion {self.postulacion.id}"
