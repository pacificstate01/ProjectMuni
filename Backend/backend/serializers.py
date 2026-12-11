from rest_framework import serializers
from .models import Concurso, Postulacion, HistorialEstado
from . import estados
from .maquina_estados import nombre_usuario
from django.contrib.auth import get_user_model
from django.utils import timezone

User = get_user_model()

class ConcursoSerializer(serializers.ModelSerializer):
    creado_por_nombre = serializers.SerializerMethodField()
    activo = serializers.BooleanField(read_only=True)
    # Active and inside its dates right now: the applicant can start or send a postulación
    recibe_postulaciones = serializers.BooleanField(read_only=True)
    total_postulaciones = serializers.SerializerMethodField()
    anio = serializers.IntegerField(read_only=True)
    archivado_por_nombre = serializers.SerializerMethodField()
    error_archivar = serializers.SerializerMethodField()
    postulaciones_sin_resultado = serializers.SerializerMethodField()

    class Meta:
        model = Concurso
        fields = [
            'id',
            'nombre',
            'descripcion',
            'fondo',
            'tipo',
            'fecha_apertura',
            'fecha_cierre',
            'estado',
            'creado_por_nombre',
            'fecha_creacion',
            'activo',
            'recibe_postulaciones',
            'total_postulaciones',
            'anio',
            'archivado',
            'fecha_archivado',
            'archivado_por_nombre',
            'error_archivar',
            'postulaciones_sin_resultado',
        ]
        # Archiving goes only through the archivar / desarchivar actions
        read_only_fields = ['creado_por', 'fecha_creacion', 'fecha_actualizacion', 'archivado', 'fecha_archivado']
    
    def validate(self, attrs):
        """
        Ensure fecha_cierre is after fecha_apertura (mirrors model clean()). An
        edit that sends only one of them is compared with the stored other one
        (otherwise the database constraint would answer with a server error).
        """
        fecha_cierre = attrs.get('fecha_cierre', getattr(self.instance, 'fecha_cierre', None))
        fecha_apertura = attrs.get('fecha_apertura', getattr(self.instance, 'fecha_apertura', None))
        if 'fondo' in attrs:
            attrs['fondo'] = (attrs['fondo'] or '').strip()
        if fecha_cierre and fecha_apertura and fecha_cierre <= fecha_apertura:
            raise serializers.ValidationError({
                'fecha_cierre': 'La fecha de cierre debe ser posterior a la fecha de apertura.'
            })
        return attrs

    def get_total_postulaciones(self, obj):
        # Use the annotation if available (from get_queryset), otherwise fall back to the model property
        if hasattr(obj, '_total_postulaciones'):
            return obj._total_postulaciones
        return obj.postulaciones.count() if hasattr(obj, 'postulaciones') else 0

    def get_archivado_por_nombre(self, obj):
        u = obj.archivado_por
        if not u:
            return None
        return ' '.join(filter(None, [u.primer_nombre, u.primer_apellido])) or u.email

    def get_postulaciones_sin_resultado(self, obj):
        """Submitted postulaciones still waiting for a decision (enviada, en revisión, subsanación)."""
        pendientes = getattr(obj, '_pendientes', None)
        return pendientes if pendientes is not None else obj.postulaciones_sin_resultado().count()

    def get_error_archivar(self, obj):
        # Uses the annotation of the list when present (one query for every concurso)
        return obj.error_archivar(getattr(obj, '_pendientes', None))

    def get_creado_por_nombre(self, obj):
        if obj.creado_por:
            return f"{obj.creado_por.primer_nombre} {obj.creado_por.primer_apellido}"
        return None
    
    def create(self, validated_data):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['creado_por'] = request.user
        return super().create(validated_data)
    

class PostulacionSerializer(serializers.ModelSerializer):
    usuario_email = serializers.EmailField(source='usuario.email', read_only=True)
    usuario_nombre = serializers.SerializerMethodField()
    concurso_nombre = serializers.CharField(source='concurso.nombre', read_only=True)
    concurso_estado = serializers.CharField(source='concurso.estado', read_only=True)
    concurso_archivado = serializers.BooleanField(source='concurso.archivado', read_only=True)
    concurso_anio = serializers.IntegerField(source='concurso.anio', read_only=True)
    en_historial = serializers.BooleanField(read_only=True)
    # No admisible because the subsanación deadline passed: decided by the system, not a reviewer
    vencida_por_plazo = serializers.BooleanField(read_only=True)
    # While 'en revisión': the reviewer who started it (only they or the Inspector Jefe continue it)
    revisor_en_curso_id = serializers.IntegerField(read_only=True)
    revisor_en_curso_nombre = serializers.SerializerMethodField()
    # Review clock: when "Iniciar revisión" was pressed and the seconds elapsed since
    # (counted by the server, so the reviewer's computer clock doesn't matter)
    revision_iniciada_en = serializers.DateTimeField(read_only=True)
    revision_segundos = serializers.SerializerMethodField()
    archivado_por_nombre = serializers.SerializerMethodField()
    # Whether the email about the current state really went out to the applicant
    correo_postulante = serializers.SerializerMethodField()

    completa = serializers.BooleanField(read_only=True)
    puede_enviar = serializers.BooleanField(read_only=True)
    
    # --- FIX START ---
    # Changed from PrimaryKeyRelatedField to SerializerMethodField
    # This forces DRF to use get_form2a_id() instead of looking for a database link
    form2a_id = serializers.SerializerMethodField()
    form2b_id = serializers.SerializerMethodField()
    # --- FIX END ---

    fecha_postulacion = serializers.DateTimeField(source='fecha_envio', read_only=True)
    dias_restantes_subsanacion = serializers.IntegerField(read_only=True)
    fecha_limite_subsanacion = serializers.DateTimeField(read_only=True)
    
    formularios_reabribles = serializers.SerializerMethodField()
    class Meta:
        model = Postulacion
        fields = [
            'id',
            'concurso',
            'usuario',
            'estado',
            'codigo_folio',
            'rut_institucion',
            'nombre_institucion',
            'titulo_proyecto',
            'monto_solicitado',
            'form2a_completado',
            'form2b_completado',
            'form2a_fecha_completado',
            'form2b_fecha_completado',
            'fecha_creacion',
            'fecha_envio',
            'fecha_postulacion',
            'usuario_email',
            'usuario_nombre',
            'concurso_nombre',
            'concurso_estado',
            'concurso_archivado',
            'concurso_anio',

            'completa',
            'puede_enviar',
            'form2a_id', 
            'form2b_id',
            'comentarios_admin',
            'observaciones_campos',
            'evaluado_por',
            'fecha_evaluacion',
            'fecha_subsanacion',
            'dias_restantes_subsanacion',
            'fecha_limite_subsanacion',
            'formularios_reabribles',
            'archivada',
            'fecha_archivado',
            'archivado_por_nombre',
            'en_historial',
            'vencida_por_plazo',
            'revisor_en_curso_id',
            'revisor_en_curso_nombre',
            'revision_iniciada_en',
            'revision_segundos',
            'correo_postulante',
        ]
        read_only_fields = [
            'usuario', 'fecha_creacion', 'fecha_actualizacion', 'fecha_envio',
            'estado', 'codigo_folio', 'rut_institucion', 'nombre_institucion', 'titulo_proyecto', 'monto_solicitado',
            'comentarios_admin', 'observaciones_campos', 'evaluado_por', 'fecha_evaluacion',
            'fecha_subsanacion', 'dias_restantes_subsanacion', 'fecha_limite_subsanacion',
            'archivada', 'fecha_archivado',
        ]

    def get_archivado_por_nombre(self, obj):
        u = obj.archivado_por
        if not u:
            return None
        return ' '.join(filter(None, [u.primer_nombre, u.primer_apellido])) or u.email

    def get_formularios_reabribles(self, obj):
        """Completed forms the applicant can still reopen ("Editar"); only for the owner."""
        request = self.context.get('request')
        if request is None or request.user.id != obj.usuario_id:
            return []
        return [key for key in Postulacion.FORM_KEYS if obj.error_reapertura(key) is None]

    def get_form2a_id(self, obj):
        form = obj.formulario('form2a')
        return form.id if form else None

    def get_form2b_id(self, obj):
        form = obj.formulario('form2b')
        return form.id if form else None
    
    def get_revisor_en_curso_nombre(self, obj):
        return nombre_usuario(obj.revisor_en_curso) or None

    def get_revision_segundos(self, obj):
        inicio = obj.revision_iniciada_en
        return max(0, int((timezone.now() - inicio).total_seconds())) if inicio else None

    def get_correo_postulante(self, obj):
        """
        The email about the current state to the applicant's account address:
        {"estado_envio": "pendiente" | "enviando" | "enviado" | "fallido" | "descartado",
        "enviado_en": ...}, or None when this state sends no email. The list
        annotates it (PostulacionViewSet.get_queryset); otherwise it's one query.
        """
        if hasattr(obj, '_correo_estado_envio'):
            estado_envio, enviado_en, para_estado = (
                obj._correo_estado_envio, obj._correo_enviado_en, obj._correo_para_estado)
        else:
            fila = (obj.correos.filter(es_cuenta=True).order_by('-id')
                    .values_list('estado_envio', 'enviado_en', 'historial__estado_nuevo').first())
            estado_envio, enviado_en, para_estado = fila or (None, None, None)
        if estado_envio is None or para_estado != obj.estado:
            return None
        return {'estado_envio': estado_envio, 'enviado_en': enviado_en}

    def get_usuario_nombre(self, obj):
        if obj.usuario:
            nombre = obj.usuario.primer_nombre or ""
            apellido = obj.usuario.primer_apellido or ""
            full_name = f"{nombre} {apellido}".strip()
            return full_name if full_name else obj.usuario.email
        return "Usuario Desconocido"
    
    def create(self, validated_data):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['usuario'] = request.user
        
        concurso = validated_data.get('concurso')
        usuario = validated_data.get('usuario')
        
        if concurso and usuario:
            existing = Postulacion.objects.filter(
                concurso=concurso, 
                usuario=usuario
            ).first()
            
            if existing:
                raise serializers.ValidationError(
                    "Ya tienes una postulación para este concurso"
                )
        
        return super().create(validated_data)

class HistorialEstadoSerializer(serializers.ModelSerializer):
    estado_anterior_label = serializers.SerializerMethodField()
    estado_nuevo_label = serializers.SerializerMethodField()
    origen_label = serializers.CharField(source='get_origen_display', read_only=True)
    usuario_nombre = serializers.SerializerMethodField()

    class Meta:
        model = HistorialEstado
        fields = ['id', 'estado_anterior', 'estado_anterior_label', 'estado_nuevo', 'estado_nuevo_label',
                  'origen', 'origen_label', 'usuario_nombre', 'motivo', 'fecha']
        read_only_fields = fields

    def get_estado_anterior_label(self, obj):
        return estados.ETIQUETAS.get(obj.estado_anterior, '') if obj.estado_anterior else ''

    def get_estado_nuevo_label(self, obj):
        return estados.ETIQUETAS.get(obj.estado_nuevo, obj.estado_nuevo)

    def get_usuario_nombre(self, obj):
        """Reviewers see who made each change; the applicant doesn't see reviewer names."""
        if obj.usuario is None:
            return 'Sistema'
        request = self.context.get('request')
        viewer = getattr(request, 'user', None)
        es_revisor = viewer is not None and (
            viewer.is_superuser or getattr(viewer, 'is_inspector', False) or getattr(viewer, 'can_create_admins', False)
        )
        if es_revisor:
            nombre = f"{obj.usuario.primer_nombre or ''} {obj.usuario.primer_apellido or ''}".strip()
            return nombre or obj.usuario.email
        return 'Usted' if obj.usuario_id == getattr(viewer, 'id', None) else 'Municipalidad'
