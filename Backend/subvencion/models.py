from django.db import models
from django.conf import settings
from backend.models import Concurso  # Import Concurso model

class Form2ASubmission(models.Model):
    ESTADOS = (
        ('borrador', 'Borrador'),
        ('enviada', 'Enviada'),
        ('en_revision', 'En Revisión'),
        ('subsanacion', 'Periodo de Subsanación'),
        ('aprobada', 'Aprobada'),
        ('rechazada', 'Rechazada'),
    )
    
    id = models.AutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    
    # ADD THIS: Link to Concurso
    concurso = models.ForeignKey(
        Concurso,
        on_delete=models.CASCADE,
        related_name='form2a_submissions',
        null=True,  # Allow null for existing data
        blank=True
    )

    paso1_data = models.JSONField()  # Identificación de la Institución
    paso2_data = models.JSONField()  # Información del Proyecto
    paso3_data = models.JSONField()  # Presupuesto
    paso4_data = models.JSONField()  # Beneficiarios
    paso5_data = models.JSONField()  # Documentos
    paso6_data = models.JSONField()  # Revisión y Envío
    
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
        # Optional: Ensure one Form2A per user per concurso
        unique_together = ['user', 'concurso']
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f"Form2A-{self.id} - {self.user} - {self.estado}"


class Form2BSubmission(models.Model):
    ESTADOS = (
        ('borrador', 'Borrador'),
        ('enviada', 'Enviada'),
        ('en_revision', 'En Revisión'),
        ('subsanacion', 'Periodo de Subsanación'),
        ('aprobada', 'Aprobada'),
        ('rechazada', 'Rechazada'),
    )
    
    id = models.AutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    
    # ADD THIS: Link to Concurso
    concurso = models.ForeignKey(
        Concurso,
        on_delete=models.CASCADE,
        related_name='form2b_submissions',
        null=True,  # Allow null for existing data
        blank=True
    )
    
    # Form data for Form2B (7 steps)
    paso1_data = models.JSONField()
    paso2_data = models.JSONField()
    paso3_data = models.JSONField()
    paso4_data = models.JSONField()
    paso5_data = models.JSONField()
    paso6_data = models.JSONField()
    paso7_data = models.JSONField()
    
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
        # Optional: Ensure one Form2B per user per concurso
        unique_together = ['user', 'concurso']
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f"Form2B-{self.id} - {self.user} - {self.estado}"