from django.db import models
from django.utils import timezone
from django.contrib.auth import get_user_model

User = get_user_model()

class Concurso(models.Model):
    ESTADOS = [
        ('borrador', 'Borrador'),
        ('activo', 'Activo'),
        ('finalizado', 'Finalizado'),
        ('cancelado', 'Cancelado'),
    ]
    
    nombre = models.CharField(max_length=200)
    descripcion = models.TextField()
    fondo = models.CharField(max_length=100)
    fecha_apertura = models.DateTimeField(default=timezone.now)
    fecha_cierre = models.DateTimeField(default=timezone.now)
    estado = models.CharField(max_length=20, choices=ESTADOS, default='borrador')
    creado_por = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='concursos_creados')
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-fecha_creacion']
    
    def __str__(self):
        return self.nombre
    
    @property
    def activo(self):
        return self.estado == 'activo'
    
    @property
    def total_postulaciones(self):
        # Now this will work because we'll create the Postulacion model
        return self.postulaciones.count()


class Postulacion(models.Model):
    ESTADOS_POSTULACION = [
        ('borrador', 'Borrador'),
        ('enviada', 'Enviada'),
        ('revisando', 'Revisando'),
        ('aprobada', 'Aprobada'),
        ('rechazada', 'Rechazada'),
    ]
    
    # RELATIONSHIPS
    concurso = models.ForeignKey(
        Concurso, 
        on_delete=models.CASCADE, 
        related_name='postulaciones'  # This is what allows concurso.postulaciones.count()
    )
    usuario = models.ForeignKey(
        User, 
        on_delete=models.CASCADE, 
        related_name='postulaciones'
    )
    
    # STATUS
    estado = models.CharField(
        max_length=20, 
        choices=ESTADOS_POSTULACION, 
        default='borrador'
    )
    
    # FORMS STATUS (you mentioned Form2A and Form2B)
    form2a_completado = models.BooleanField(default=False)
    form2b_completado = models.BooleanField(default=False)
    form2a_fecha_completado = models.DateTimeField(null=True, blank=True)
    form2b_fecha_completado = models.DateTimeField(null=True, blank=True)
    
    # TIMESTAMPS
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    fecha_envio = models.DateTimeField(null=True, blank=True)  # When user submits
    
    # ADDITIONAL INFO (optional)
    nota_inspector = models.TextField(blank=True, null=True)
    puntaje = models.IntegerField(default=0, null=True, blank=True)
    
    class Meta:
        ordering = ['-fecha_creacion']
        unique_together = ['concurso', 'usuario']  # One user can only apply once per concurso
    
    def __str__(self):
        return f"Postulación de {self.usuario.email} a {self.concurso.nombre}"
    
    @property
    def completa(self):
        """Check if both forms are completed"""
        return self.form2a_completado and self.form2b_completado
    
    @property
    def puede_enviar(self):
        """Check if ready to submit"""
        return self.completa and self.estado == 'borrador'
    
    def enviar(self):
        """Submit the application"""
        if self.puede_enviar:
            self.estado = 'enviada'
            self.fecha_envio = timezone.now()
            self.save()
            return True
        return False