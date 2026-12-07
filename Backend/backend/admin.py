# backend/admin.py
from django.contrib import admin, messages
from .models import ComprobanteEnvio, Concurso, HistorialEstado, NotificacionCorreo, Postulacion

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

class HistorialEstadoInline(admin.TabularInline):
    """Read-only: history rows are written only by backend.maquina_estados."""
    model = HistorialEstado
    fields = ('fecha', 'estado_anterior', 'estado_nuevo', 'origen', 'usuario', 'motivo')
    readonly_fields = fields
    extra = 0
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


class NotificacionCorreoInline(admin.TabularInline):
    """Read-only: the emails are written by backend.notificaciones and sent by backend.correo."""
    model = NotificacionCorreo
    fields = ('creado', 'tipo', 'destinatario', 'estado_envio', 'intentos', 'enviado_en', 'ultimo_error')
    readonly_fields = fields
    extra = 0
    can_delete = False
    show_change_link = True

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Postulacion)
class PostulacionAdmin(admin.ModelAdmin):
    inlines = [HistorialEstadoInline, NotificacionCorreoInline]

    def has_delete_permission(self, request, obj=None):
        # Only empty drafts can be deleted (Postulacion.delete enforces it too)
        if obj is not None and not obj.es_borrador_vacio:
            return False
        return super().has_delete_permission(request, obj)
    list_display = ('usuario', 'concurso', 'codigo_folio', 'nombre_institucion', 'estado', 'completa', 'fecha_creacion')
    list_filter = ('estado', 'concurso', 'form2a_completado', 'form2b_completado')
    search_fields = ('usuario__email', 'concurso__nombre', 'codigo_folio',
                     'nombre_institucion', 'rut_institucion', 'titulo_proyecto')
    # The state only changes through backend.maquina_estados.cambiar_estado (with history)
    readonly_fields = ('estado', 'fecha_creacion', 'fecha_actualizacion', 'fecha_envio', 'codigo_folio',
                       'rut_institucion', 'nombre_institucion', 'titulo_proyecto', 'monto_solicitado')
    
    fieldsets = (
        ('Información Básica', {
            'fields': ('concurso', 'usuario', 'estado', 'codigo_folio')
        }),
        ('Datos de los formularios (sincronizados)', {
            'fields': ('nombre_institucion', 'rut_institucion', 'titulo_proyecto', 'monto_solicitado')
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


@admin.register(NotificacionCorreo)
class NotificacionCorreoAdmin(admin.ModelAdmin):
    """The email outbox. Read-only; "Reintentar envío" puts the selected emails back in the queue."""
    list_display = ('creado', 'postulacion', 'tipo', 'destinatario', 'estado_envio', 'intentos', 'enviado_en')
    list_filter = ('estado_envio', 'tipo', 'es_cuenta')
    search_fields = ('destinatario', 'postulacion__codigo_folio', 'asunto')
    date_hierarchy = 'creado'
    list_select_related = ('postulacion__usuario', 'postulacion__concurso')
    actions = ['reintentar_envio']

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in self.model._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @admin.action(description='Reintentar envío de los correos seleccionados')
    def reintentar_envio(self, request, queryset):
        from . import correo
        ids = list(queryset.values_list('pk', flat=True))
        encolados = correo.reencolar(ids)
        resumen = correo.entregar(ids=ids)
        self.message_user(request, f"{encolados} en cola. Enviados: {resumen['enviados']}, por reintentar: "
                                   f"{resumen['reintentar']}, fallidos: {resumen['fallidos']}.", messages.INFO)


@admin.register(ComprobanteEnvio)
class ComprobanteEnvioAdmin(admin.ModelAdmin):
    """What was sent on each envío, frozen. Read-only: it's evidence."""
    list_display = ('postulacion', 'numero_envio', 'fecha_envio', 'codigo')
    search_fields = ('postulacion__codigo_folio',)
    list_select_related = ('postulacion__usuario', 'postulacion__concurso')

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in self.model._meta.fields] + ['codigo']

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False  # view only

    def has_delete_permission(self, request, obj=None):
        return False
