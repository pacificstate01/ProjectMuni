from django.db import models
from backend.models import Postulacion


class Form2ASubmission(models.Model):
    """
    Form F-2.A of a postulación (1:1). Its state, evaluation and completion
    live in the Postulacion (estado, form2a_completado, form2a_fecha_completado).
    """
    id = models.AutoField(primary_key=True)
    FORM_KEY = 'form2a'
    postulacion = models.OneToOneField(Postulacion, on_delete=models.PROTECT, related_name='form2a')
    # Version of the JSON Schema the pasoN_data follow (subvencion/schemas/form2a_v<N>/)
    schema_version = models.PositiveSmallIntegerField(default=1)

    paso1_data = models.JSONField(default=dict)
    paso2_data = models.JSONField(default=dict)
    paso3_data = models.JSONField(default=dict)
    paso4_data = models.JSONField(default=dict)
    paso5_data = models.JSONField(default=dict)
    paso6_data = models.JSONField(default=dict)

    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f"Form2A-{self.id} - postulación {self.postulacion_id}"


class Form2BSubmission(models.Model):
    """
    Form F-2.B of a postulación (1:1). Its state, evaluation and completion
    live in the Postulacion (estado, form2b_completado, form2b_fecha_completado).
    """
    id = models.AutoField(primary_key=True)
    FORM_KEY = 'form2b'
    postulacion = models.OneToOneField(Postulacion, on_delete=models.PROTECT, related_name='form2b')
    # Version of the JSON Schema the pasoN_data follow (subvencion/schemas/form2b_v<N>/)
    schema_version = models.PositiveSmallIntegerField(default=1)

    paso1_data = models.JSONField(default=dict)
    paso2_data = models.JSONField(default=dict)
    paso3_data = models.JSONField(default=dict)
    paso4_data = models.JSONField(default=dict)
    paso5_data = models.JSONField(default=dict)
    paso6_data = models.JSONField(default=dict)
    paso7_data = models.JSONField(default=dict)

    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f"Form2B-{self.id} - postulación {self.postulacion_id}"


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
