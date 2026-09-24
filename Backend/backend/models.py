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
    
    TIPOS_CONCURSO = [
        ('ordinario', 'Ordinario'),
        ('extraordinario', 'Extraordinario'),
    ]
    
    nombre = models.CharField(max_length=200)
    descripcion = models.TextField()
    fondo = models.CharField(max_length=100, blank=True, default="")
    tipo = models.CharField(max_length=20, choices=TIPOS_CONCURSO, default='ordinario')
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
        return f"{self.nombre} ({self.get_tipo_display()})"
    
    @property
    def activo(self):
        return self.estado == 'activo'

    @property
    def recibe_postulaciones(self):
        """Applications are accepted only while the concurso is active and inside its dates."""
        now = timezone.now()
        return self.estado == 'activo' and self.fecha_apertura <= now <= self.fecha_cierre
    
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
    
    # FOLIO CODE — auto-generated on submission
    # Format: {PO|PE}{YY}{NNNN} — e.g. PO260001
    # Uses global continuous increment per type+year to avoid gaps
    codigo_folio = models.CharField(max_length=20, unique=True, blank=True, null=True)
    
    # FORMS STATUS 
    form2a_completado = models.BooleanField(default=False)
    form2b_completado = models.BooleanField(default=False)
    form2a_fecha_completado = models.DateTimeField(null=True, blank=True)
    form2b_fecha_completado = models.DateTimeField(null=True, blank=True)
    
    
    # ADMIN COMMENTS (for rejection / correction requests)
    comentarios_admin = models.TextField(blank=True, default='')

    # FIELD-LEVEL OBSERVATIONS (subsanación)
    # { "form2a": { "paso2": { "rut": { "motivo": "...", "valor_anterior": {...} } } }, "form2b": {...} }
    # While estado == 'subsanacion', the applicant can only edit these fields.
    observaciones_campos = models.JSONField(default=dict, blank=True)

    # TIMESTAMPS
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    fecha_envio = models.DateTimeField(null=True, blank=True)  # When user submits
    fecha_subsanacion = models.DateTimeField(null=True, blank=True)  # When admin requests corrections

    # AUDIT: last reviewer decision (aprobar / rechazar / subsanar)
    evaluado_por = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='postulaciones_evaluadas'
    )
    fecha_evaluacion = models.DateTimeField(null=True, blank=True)
    
    
    class Meta:
        ordering = ['-fecha_creacion']
        unique_together = ['concurso', 'usuario']  # One user can only apply once per concurso
    
    def __str__(self):
        folio = f" [{self.codigo_folio}]" if self.codigo_folio else ""
        return f"Postulación de {self.usuario.email} a {self.concurso.nombre}{folio}"
    
    @staticmethod
    def generate_folio(concurso):
        """
        Generates a unique folio code for a postulación.
        Format: {TYPE_PREFIX}{YY}{NNNN}
        - PO = Ordinario, PE = Extraordinario
        - YY = last 2 digits of current year
        - NNNN = zero-padded sequential number (global per type+year)
        
        Uses global continuous increment per type+year. Never resets within
        the same year to avoid duplicates and database conflicts.
        
        IMPORTANT: Must be called inside a transaction.atomic() block —
        select_for_update() locks matching rows to prevent concurrent
        submissions from generating duplicate folio codes.
        """
        now = timezone.now()
        year_suffix = now.strftime('%y')  # e.g. '26'
        month_suffix = now.strftime('%m') # e.g. '03'
        
        # Determine prefix from concurso type
        tipo_prefix = 'PO' if concurso.tipo == 'ordinario' else 'PE'
        
        # Find the highest existing folio for this type+year+month
        # select_for_update() locks these rows to prevent race conditions
        prefix_pattern = f"{tipo_prefix}{year_suffix}{month_suffix}"
        last_folio = (
            Postulacion.objects
            .select_for_update()
            .filter(codigo_folio__startswith=prefix_pattern)
            .order_by('-codigo_folio')
            .values_list('codigo_folio', flat=True)
            .first()
        )
        
        if last_folio:
            # Extract the numeric suffix and increment
            numeric_part = last_folio[len(prefix_pattern):]
            next_number = int(numeric_part) + 1
        else:
            next_number = 1
        
        # Return with variable length padding (minimum 3 digits per user example '105')
        # If it reaches 1000+, it will automatically use 4+ digits
        return f"{prefix_pattern}{next_number:03d}"
    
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