from django.db import models
from django.utils import timezone
from django.contrib.auth import get_user_model

from . import estados

User = get_user_model()

class Concurso(models.Model):
    ESTADOS = [
        ('borrador', 'Borrador'),
        ('activo', 'Activo'),
        ('finalizado', 'Finalizado'),
        ('cancelado', 'Cancelado'),
    ]
    
    # A closed concurso can't be edited any more (see ConcursoViewSet.update)
    ESTADOS_CERRADOS = ('finalizado', 'cancelado')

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
    # Archive: a finished concurso (and its postulaciones) leaves the main lists
    # and is kept, by year, in the Archivo (see error_archivar)
    archivado = models.BooleanField(default=False, db_index=True)
    fecha_archivado = models.DateTimeField(null=True, blank=True)
    archivado_por = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True,
                                      related_name='concursos_archivados')
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-fecha_creacion']
        constraints = [
            models.CheckConstraint(
                condition=models.Q(fecha_cierre__gte=models.F('fecha_apertura')),
                name='concurso_cierre_despues_de_apertura',
            ),
        ]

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

    @property
    def anio(self):
        """Year the concurso belongs to in the Archivo: the (local) year it opened."""
        return timezone.localtime(self.fecha_apertura).year if self.fecha_apertura else None

    def postulaciones_sin_resultado(self):
        """Submitted postulaciones still waiting for the reviewer or for corrections."""
        return self.postulaciones.filter(estado__in=estados.EN_EVALUACION | {estados.REQUIERE_SUBSANACION})

    def error_archivar(self, pendientes=None):
        """
        Why the concurso can't be archived yet, or None. It must be closed
        (finalizado / cancelado) and every submitted postulación must have its
        result (admisible, no admisible or anulada). Drafts never sent don't block.
        `pendientes` may come precomputed (an annotation of the list).
        """
        if self.archivado:
            return 'El concurso ya está archivado.'
        if self.estado not in self.ESTADOS_CERRADOS:
            return 'Solo se puede archivar un concurso finalizado o cancelado.'
        if pendientes is None:
            pendientes = self.postulaciones_sin_resultado().count()
        if pendientes:
            return (f'Tiene {pendientes} {"postulación" if pendientes == 1 else "postulaciones"} sin resultado: '
                    'deben quedar admisibles, no admisibles o anuladas antes de archivar.')
        return None


class BorradoNoPermitido(Exception):
    """Only empty drafts can be physically deleted; anything else is annulled instead."""


class PostulacionQuerySet(models.QuerySet):
    def delete(self):
        """Bulk delete goes through the same rule as a single delete (e.g. admin actions)."""
        total = 0
        for postulacion in self:
            total += postulacion.delete()[0]
        return total, {self.model._meta.label: total}

    def eliminar_datos_de_prueba(self):
        """
        Physical delete WITHOUT the rules, for the DEBUG-only seed command. Never
        call it from application code.
        """
        from subvencion.models import Form2ASubmission, Form2BSubmission
        Form2ASubmission.objects.filter(postulacion__in=self).delete()
        Form2BSubmission.objects.filter(postulacion__in=self).delete()
        HistorialEstado.objects.filter(postulacion__in=self).delete()
        return super().delete()


class Postulacion(models.Model):
    ESTADOS_POSTULACION = estados.ESTADOS_POSTULACION

    DIAS_LIMITE_SUBSANACION = 15  # Declared no admisible after 15 days without corrections
    
    concurso = models.ForeignKey(
        Concurso, 
        on_delete=models.PROTECT,  # can't be deleted while it has postulaciones
        related_name='postulaciones'
    )
    usuario = models.ForeignKey(
        User, 
        on_delete=models.PROTECT,  # can't be deleted while it has postulaciones
        related_name='postulaciones'
    )
    
    # STATUS
    estado = models.CharField(
        max_length=20, 
        choices=estados.ESTADOS_POSTULACION,
        default=estados.BORRADOR
    )
    
    # FOLIO CODE — assigned on the first submission and kept on re-submissions
    # Format: {PO|PE}{YY}{MM}{NNN} — e.g. PO2612001 (see generate_folio)
    codigo_folio = models.CharField(max_length=20, unique=True, blank=True, null=True)
    
    # FORMS STATUS 
    form2a_completado = models.BooleanField(default=False)
    form2b_completado = models.BooleanField(default=False)
    form2a_fecha_completado = models.DateTimeField(null=True, blank=True)
    form2b_fecha_completado = models.DateTimeField(null=True, blank=True)
    
    
    # ADMIN COMMENTS (for rejection / correction requests)
    comentarios_admin = models.TextField(blank=True, default='')

    # PROMOTED FROM THE FORMS' JSON (kept in sync by subvencion.columnas on every save):
    # searches, filters and reports use these columns, never the JSON.
    rut_institucion = models.CharField(max_length=12, blank=True, default='', db_index=True,
                                       help_text='F-2.A paso 1 "rut", normalizado: 76354771-K')
    nombre_institucion = models.CharField(max_length=255, blank=True, default='',
                                          help_text='F-2.A paso 1 "institucion"')
    titulo_proyecto = models.CharField(max_length=300, blank=True, default='',
                                       help_text='F-2.B paso 1 "titulo"')
    monto_solicitado = models.PositiveBigIntegerField(null=True, blank=True,
                                                      help_text='F-2.A paso 4 "monto_total", en pesos')

    # FIELD-LEVEL OBSERVATIONS (subsanación)
    # { "form2a": { "paso2": { "rut": { "motivo": "...", "valor_anterior": {...} } } }, "form2b": {...} }
    # While estado == requiere_subsanacion, the applicant can only edit these fields.
    observaciones_campos = models.JSONField(default=dict, blank=True)

    # TIMESTAMPS
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    fecha_envio = models.DateTimeField(null=True, blank=True)  # When user submits
    fecha_subsanacion = models.DateTimeField(null=True, blank=True)  # When admin requests corrections

    # AUDIT: last reviewer decision (admisible / no admisible / subsanación)
    evaluado_por = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='postulaciones_evaluadas'
    )
    fecha_evaluacion = models.DateTimeField(null=True, blank=True)

    # Archive of a single postulación with its final result (the whole concurso can be archived too)
    archivada = models.BooleanField(default=False, db_index=True)
    fecha_archivado = models.DateTimeField(null=True, blank=True)
    archivado_por = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True,
                                      related_name='postulaciones_archivadas')

    objects = PostulacionQuerySet.as_manager()

    class Meta:
        ordering = ['-fecha_creacion']
        unique_together = ['concurso', 'usuario']  # One user can only apply once per concurso
        # usuario and evaluado_por already have their foreign-key index
        indexes = [
            models.Index(fields=['concurso', 'estado'], name='postulacion_concurso_estado'),
            models.Index(fields=['fecha_envio'], name='postulacion_fecha_envio'),
            models.Index(fields=['estado', 'fecha_envio'], name='postulacion_estado_envio'),
        ]
        constraints = [
            # Sent at least once <=> has a submission date (a draft never has one;
            # an anulada may or may not, depending on when it was annulled)
            models.CheckConstraint(
                condition=(
                    models.Q(estado=estados.BORRADOR, fecha_envio__isnull=True)
                    | models.Q(estado__in=sorted(estados.ENVIADOS), fecha_envio__isnull=False)
                    | models.Q(estado=estados.ANULADA)
                ),
                name='postulacion_fecha_envio_segun_estado',
            ),
            models.CheckConstraint(
                condition=~models.Q(estado=estados.REQUIERE_SUBSANACION) | models.Q(fecha_subsanacion__isnull=False),
                name='postulacion_subsanacion_con_fecha',
            ),
            models.CheckConstraint(
                condition=(
                    ~models.Q(estado__in=sorted(estados.RESUELTOS))
                    | models.Q(evaluado_por__isnull=False, fecha_evaluacion__isnull=False)
                ),
                name='postulacion_dictamen_con_evaluador',
            ),
            models.CheckConstraint(
                condition=~models.Q(estado__in=sorted(estados.ENVIADOS)) | models.Q(codigo_folio__isnull=False),
                name='postulacion_enviada_con_folio',
            ),
            models.CheckConstraint(
                condition=models.Q(fecha_envio__isnull=True) | models.Q(fecha_envio__gte=models.F('fecha_creacion')),
                name='postulacion_envio_despues_de_creacion',
            ),
        ]
    
    def __str__(self):
        folio = f" [{self.codigo_folio}]" if self.codigo_folio else ""
        return f"Postulación de {self.usuario.email} a {self.concurso.nombre}{folio}"
    
    @staticmethod
    def generate_folio(concurso):
        """
        Generates a unique folio code for a postulación.
        Format: {TYPE_PREFIX}{YY}{MM}{NNN}, e.g. PO2612001
        - PO = Ordinario, PE = Extraordinario
        - YY, MM = year and month of the submission, in Chile's time (an envío
          on 31 December at 22:30 is a December folio, not January's)
        - NNN = sequential number per type + year + month, at least 3 digits
          (it grows to 4+ digits after 999)

        The number restarts every month, because the prefix includes the month.

        IMPORTANT: Must be called inside a transaction.atomic() block —
        select_for_update() locks matching rows to prevent concurrent
        submissions from generating duplicate folio codes.
        """
        now = timezone.localtime()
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
    
    @staticmethod
    def enviada_de_la_organizacion(concurso_id, rut_institucion, excluir=None):
        """
        The postulación of another account already sent to the concurso for the same
        organization (the institution's RUT, as rut_institucion stores it:
        "76354771-K"), or None. Drafts don't count, and neither does an annulled
        one: an organization applies once per concurso (backend/views.py _error_envio).
        """
        if not rut_institucion:
            return None
        otras = Postulacion.objects.filter(concurso_id=concurso_id, rut_institucion=rut_institucion,
                                           estado__in=estados.ENVIADOS)
        if excluir is not None:
            otras = otras.exclude(pk=excluir)
        return otras.order_by('fecha_envio', 'id').first()

    @staticmethod
    def mensaje_organizacion_repetida(rut_institucion):
        """Why a second postulación of the same organization can't be sent (impersonal: forms and portal show it)."""
        from .rut import formatear_rut
        return (f'Esta organización (RUT {formatear_rut(rut_institucion)}) ya tiene una postulación enviada en este '
                'concurso desde otra cuenta. Cada organización puede postular una sola vez por concurso: para '
                'corregir esa postulación hay que contactar a la municipalidad.')

    @property
    def completa(self):
        return self.form2a_completado and self.form2b_completado
    
    @property
    def puede_enviar(self):
        return self.completa and estados.puede_pasar(self.estado, estados.ENVIADA, estados.ORIGEN_ENVIO)

    FORM_KEYS = ('form2a', 'form2b')

    @property
    def es_borrador_vacio(self):
        """A draft whose forms weren't started or have no data in any step."""
        if self.estado != estados.BORRADOR:
            return False
        for form_key in self.FORM_KEYS:
            form = self.formulario(form_key)
            if form is not None and any(getattr(form, f'paso{n}_data', None) for n in range(1, 8)):
                return False
        return True

    def delete(self, *args, **kwargs):
        """
        Only empty drafts can be deleted (with their empty forms and history);
        any other postulación is kept for the record and must be annulled.
        """
        from django.db import transaction
        if not self.es_borrador_vacio:
            raise BorradoNoPermitido(
                'Solo se pueden eliminar borradores sin datos. Una postulación con datos o ya enviada se anula.')
        with transaction.atomic():
            for form_key in self.FORM_KEYS:
                form = self.formulario(form_key)
                if form is not None:
                    form.delete()
            self.historial.all().delete()
            return super().delete(*args, **kwargs)

    @classmethod
    def iniciar(cls, usuario, concurso):
        """
        Returns the applicant's postulación for the concurso, creating it in
        borrador the first time. Returns (postulacion, created).
        """
        from django.db import transaction
        from .maquina_estados import registrar_creacion

        with transaction.atomic():
            postulacion, creada = cls.objects.get_or_create(
                usuario=usuario, concurso=concurso, defaults={'estado': estados.BORRADOR},
            )
            if creada:
                registrar_creacion(postulacion, usuario)
        return postulacion, creada

    # Reason recorded when the scheduled job declares it no admisible (expired subsanación)
    MOTIVO_VENCIMIENTO = (
        'No admisible por plazo vencido: no se enviaron las correcciones dentro de los '
        '15 días que había para subsanar. La declaró automáticamente el sistema, no un revisor.'
    )

    @property
    def vencida_por_plazo(self):
        """No admisible because the subsanación deadline passed (the system decided, not a reviewer)."""
        anotado = getattr(self, '_vencida_por_plazo', None)
        if anotado is not None:
            return anotado
        return self.estado == estados.NO_ADMISIBLE and self.historial.filter(
            estado_nuevo=estados.NO_ADMISIBLE, origen=estados.ORIGEN_SISTEMA_VENCIMIENTO).exists()

    @property
    def revisor_en_curso_id(self):
        """
        While 'en revisión': the reviewer who started it (opened F-2.A or F-2.B).
        Only that reviewer or the Inspector Jefe can continue it. None otherwise.
        """
        if self.estado != estados.EN_REVISION:
            return None
        if hasattr(self, '_revisor_en_curso_id'):
            return self._revisor_en_curso_id
        fila = self.historial.filter(estado_nuevo=estados.EN_REVISION).order_by('-fecha', '-id').first()
        return fila.usuario_id if fila else None

    @property
    def revisor_en_curso(self):
        uid = self.revisor_en_curso_id
        return get_user_model().objects.filter(pk=uid).first() if uid else None

    @property
    def revision_iniciada_en(self):
        """
        While 'en revisión': when the reviewer pressed "Iniciar revisión". The
        review clock runs from here until the decision. None otherwise.
        """
        if self.estado != estados.EN_REVISION:
            return None
        if hasattr(self, '_revision_iniciada_en'):
            return self._revision_iniciada_en
        fila = self.historial.filter(estado_nuevo=estados.EN_REVISION).order_by('-fecha', '-id').first()
        return fila.fecha if fila else None

    ETIQUETA_VENCIDA = 'No admisible por plazo vencido'

    @property
    def etiqueta_estado(self):
        """State label; says when the system (not a reviewer) declared it no admisible."""
        return self.ETIQUETA_VENCIDA if self.vencida_por_plazo else estados.ETIQUETAS.get(self.estado, self.estado)

    @property
    def en_historial(self):
        """Archived by itself or together with its concurso: it's in the Historial, not among the current ones."""
        return self.archivada or self.concurso.archivado

    def error_archivar(self):
        """Why this postulación can't be archived yet, or None. Only a final result can."""
        if self.en_historial:
            return 'La postulación ya está en el Historial.'
        if self.estado not in estados.FINALES:
            return 'Solo se archiva una postulación admisible, no admisible o anulada.'
        return None

    def formulario(self, form_key):
        """The Form 2A / 2B of this postulación, or None if it wasn't started."""
        return getattr(self, form_key, None)

    def formulario_completado(self, form_key):
        return bool(getattr(self, f'{form_key}_completado'))

    def formulario_editable(self, form_key):
        """
        A form is editable while the postulación is editable (borrador or
        requiere_subsanación) and the form was not marked complete. Requesting a
        subsanación clears the completion flag of every form it unlocks.
        """
        return self.estado in estados.EDITABLES and not self.formulario_completado(form_key)

    def error_reapertura(self, form_key):
        """
        Why the applicant can't reopen this completed form to fix it before
        sending, or None. In a subsanación only the forms the reviewer unlocked
        (those with flagged fields) can be reopened, within the deadline.
        """
        if self.formulario(form_key) is None or not self.formulario_completado(form_key):
            return 'Este formulario no está completado.'
        if self.estado == estados.BORRADOR:
            if not self.concurso.recibe_postulaciones:
                return 'El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo).'
            return None
        if self.estado == estados.REQUIERE_SUBSANACION:
            if form_key not in (self.observaciones_campos or {}):
                return 'Este formulario no fue desbloqueado en la subsanación.'
            if self.subsanacion_expirada:
                return f'El plazo de {self.DIAS_LIMITE_SUBSANACION} días para subsanar ya venció.'
            return None
        return 'La postulación ya fue enviada y no se puede modificar.'

    def marcar_formulario(self, form_key, completado, cuando=None):
        """Sets the completion flag (and first completion date) of a form. Doesn't save."""
        setattr(self, f'{form_key}_completado', completado)
        if completado and not getattr(self, f'{form_key}_fecha_completado'):
            setattr(self, f'{form_key}_fecha_completado', cuando or timezone.now())

    @property
    def fecha_limite_subsanacion(self):
        """Returns the deadline date for corrections, or None."""
        if self.estado == estados.REQUIERE_SUBSANACION and self.fecha_subsanacion:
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
        if self.estado == estados.REQUIERE_SUBSANACION and self.fecha_subsanacion:
            return timezone.now() > self.fecha_subsanacion + timezone.timedelta(days=self.DIAS_LIMITE_SUBSANACION)
        return False

class HistorialEstado(models.Model):
    """
    One row per state change of a postulación. Written only by
    backend.maquina_estados.cambiar_estado (and by the initial data migration).
    """
    postulacion = models.ForeignKey(Postulacion, on_delete=models.PROTECT, related_name='historial')
    estado_anterior = models.CharField(max_length=20, choices=estados.ESTADOS_POSTULACION, blank=True, default='')
    estado_nuevo = models.CharField(max_length=20, choices=estados.ESTADOS_POSTULACION)
    # None when the change was made by the system (scheduled command, migration)
    usuario = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='cambios_de_estado',
    )
    fecha = models.DateTimeField(default=timezone.now)
    motivo = models.TextField(blank=True, default='')
    origen = models.CharField(max_length=20, choices=estados.ORIGENES, default=estados.ORIGEN_MANUAL)

    class Meta:
        ordering = ['fecha', 'id']
        indexes = [models.Index(fields=['postulacion', 'fecha'], name='historial_postulacion_fecha')]
        verbose_name = 'historial de estado'
        verbose_name_plural = 'historial de estados'

    def __str__(self):
        return f"Postulación {self.postulacion_id}: {self.estado_anterior or '—'} -> {self.estado_nuevo}"


class NotificacionCorreo(models.Model):
    """
    Outbox: one email to one recipient about a postulación.

    backend.notificaciones writes it in the same transaction as the state change
    that causes it, with the subject and body already rendered (a retry sends
    what was true at that moment), and backend.correo sends it afterwards,
    retrying while the mail server fails. If the state change is saved, its
    emails are saved with it.
    """
    # estado_envio (not "estado": only maquina_estados may assign Postulacion.estado)
    PENDIENTE = 'pendiente'
    ENVIANDO = 'enviando'
    ENVIADO = 'enviado'
    FALLIDO = 'fallido'
    DESCARTADO = 'descartado'
    ESTADOS_ENVIO = [
        (PENDIENTE, 'Pendiente'),
        (ENVIANDO, 'Enviando'),
        (ENVIADO, 'Enviado'),
        (FALLIDO, 'Fallido'),
        (DESCARTADO, 'Descartado'),
    ]

    COMPROBANTE_ENVIO = 'comprobante_envio'
    COMPROBANTE_REENVIO = 'comprobante_reenvio'
    SUBSANACION = 'subsanacion'
    ADMISIBLE = 'admisible'
    NO_ADMISIBLE = 'no_admisible'
    NO_ADMISIBLE_PLAZO = 'no_admisible_plazo'
    ANULADA = 'anulada'
    TIPOS = [
        (COMPROBANTE_ENVIO, 'Comprobante de envío'),
        (COMPROBANTE_REENVIO, 'Comprobante de reenvío'),
        (SUBSANACION, 'Subsanación solicitada'),
        (ADMISIBLE, 'Admisible'),
        (NO_ADMISIBLE, 'No admisible'),
        (NO_ADMISIBLE_PLAZO, 'No admisible por plazo vencido'),
        (ANULADA, 'Anulada'),
    ]

    postulacion = models.ForeignKey(Postulacion, on_delete=models.CASCADE, related_name='correos')
    # The state change that produced it
    historial = models.ForeignKey(HistorialEstado, on_delete=models.CASCADE, null=True, blank=True,
                                  related_name='correos')
    tipo = models.CharField(max_length=30, choices=TIPOS)
    destinatario = models.EmailField(max_length=254)
    # The applicant's registered account email (it receives every email; the
    # institution email typed in F-2.A gets its own copy)
    es_cuenta = models.BooleanField(default=False)
    asunto = models.CharField(max_length=255)
    cuerpo = models.TextField()

    estado_envio = models.CharField(max_length=12, choices=ESTADOS_ENVIO, default=PENDIENTE)
    intentos = models.PositiveSmallIntegerField(default=0)
    proximo_intento = models.DateTimeField(default=timezone.now)
    # Lease of the sender that claimed it; once it passes, another sender may retry it
    bloqueado_hasta = models.DateTimeField(null=True, blank=True)
    ultimo_error = models.TextField(blank=True, default='')
    creado = models.DateTimeField(default=timezone.now)
    enviado_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['creado', 'id']
        verbose_name = 'correo al postulante'
        verbose_name_plural = 'correos a postulantes'
        indexes = [models.Index(fields=['estado_envio', 'proximo_intento'], name='correo_por_enviar')]
        constraints = [
            models.UniqueConstraint(fields=['historial', 'destinatario'], name='correo_unico_por_cambio'),
        ]

    def __str__(self):
        return f'{self.get_tipo_display()} a {self.destinatario} ({self.get_estado_envio_display()})'


class ComprobanteEnvio(models.Model):
    """
    What the applicant sent on one envío (the first one or a re-envío after a
    subsanación), frozen in the same transaction: folio, institution, project,
    amount, the data of both forms and the paths of the attached files.

    `sha256` is computed from `datos` (backend.comprobantes); its first 16
    characters are the verification code printed on the comprobante emailed to
    the applicant. The files it lists are never deleted, even after a
    subsanación replaces them (subvencion.archivos counts them as referenced).
    """
    postulacion = models.ForeignKey(Postulacion, on_delete=models.PROTECT, related_name='comprobantes')
    historial = models.OneToOneField(HistorialEstado, on_delete=models.CASCADE, related_name='comprobante')
    numero_envio = models.PositiveSmallIntegerField()
    fecha_envio = models.DateTimeField()
    datos = models.JSONField()
    sha256 = models.CharField(max_length=64)
    creado = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['postulacion', 'numero_envio']
        verbose_name = 'comprobante de envío'
        verbose_name_plural = 'comprobantes de envío'
        constraints = [
            models.UniqueConstraint(fields=['postulacion', 'numero_envio'], name='comprobante_unico_por_envio'),
        ]

    @property
    def codigo(self):
        """Verification code printed on the comprobante, e.g. 4F2A-9C1B-77D0-E35A."""
        from .comprobantes import formatear_codigo
        return formatear_codigo(self.sha256)

    def __str__(self):
        return f'Comprobante {self.postulacion.codigo_folio} envío {self.numero_envio}'
