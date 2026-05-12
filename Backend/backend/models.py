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
    
    def clean(self):
        from django.core.exceptions import ValidationError
        if self.fecha_cierre and self.fecha_apertura and self.fecha_cierre <= self.fecha_apertura:
            raise ValidationError({'fecha_cierre': 'La fecha de cierre debe ser posterior a la fecha de apertura.'})
    
    def __str__(self):
        return self.nombre
    
    @property
    def activo(self):
        return self.estado == 'activo'
    
    @property
    def total_postulaciones(self):
        return self.postulaciones.count()


class Postulacion(models.Model):
    ESTADOS_POSTULACION = [
        ('borrador', 'Borrador'),
        ('enviada', 'Enviada'),
        ('revisando', 'Revisando'),
        ('aprobada', 'Aprobada'),
        ('rechazada', 'Rechazada'),
        ('subsanacion', 'Subsanación'),
    ]
    
    DIAS_LIMITE_SUBSANACION = 15  # Auto-reject after 15 days
    
    concurso = models.ForeignKey(
        Concurso, 
        on_delete=models.CASCADE, 
        related_name='postulaciones'  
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
    
    # FORMS STATUS 
    form2a_completado = models.BooleanField(default=False)
    form2b_completado = models.BooleanField(default=False)
    form2a_fecha_completado = models.DateTimeField(null=True, blank=True)
    form2b_fecha_completado = models.DateTimeField(null=True, blank=True)
    
    
    # ADMIN COMMENTS (for rejection / correction requests)
    comentarios_admin = models.TextField(blank=True, default='')
    
    # TIMESTAMPS
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    fecha_envio = models.DateTimeField(null=True, blank=True)  # When user submits
    fecha_subsanacion = models.DateTimeField(null=True, blank=True)  # When admin requests corrections
    
    
    class Meta:
        ordering = ['-fecha_creacion']
        unique_together = ['concurso', 'usuario']  # One user can only apply once per concurso
    
    def __str__(self):
        return f"Postulación de {self.usuario.email} a {self.concurso.nombre}"
    
    @property
    def completa(self):
        return self.form2a_completado and self.form2b_completado
    
    @property
    def puede_enviar(self):
        return self.completa and self.estado == 'borrador'
    
    def enviar(self):
        if self.puede_enviar:
            self.estado = 'enviada'
            self.fecha_envio = timezone.now()
            self.save()
            return True
        return False
    
    @property
    def fecha_limite_subsanacion(self):
        """Returns the deadline date for corrections, or None."""
        if self.estado == 'subsanacion' and self.fecha_subsanacion:
            return self.fecha_subsanacion + timezone.timedelta(days=self.DIAS_LIMITE_SUBSANACION)
        return None
    
    @property
    def dias_restantes_subsanacion(self):
        """Returns remaining days for corrections, or None."""
        if self.fecha_limite_subsanacion:
            delta = self.fecha_limite_subsanacion - timezone.now()
            remaining = delta.days
            return max(remaining, 0)
        return None
    
    @property
    def subsanacion_expirada(self):
        """Returns True if the 15-day correction window has expired."""
        if self.estado == 'subsanacion' and self.fecha_subsanacion:
            return timezone.now() > self.fecha_subsanacion + timezone.timedelta(days=self.DIAS_LIMITE_SUBSANACION)
        return False