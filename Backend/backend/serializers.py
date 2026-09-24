from rest_framework import serializers
from .models import Concurso, Postulacion
from django.contrib.auth import get_user_model

User = get_user_model()

class ConcursoSerializer(serializers.ModelSerializer):
    creado_por_nombre = serializers.SerializerMethodField()
    activo = serializers.BooleanField(read_only=True)
    total_postulaciones = serializers.SerializerMethodField()
    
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
            'total_postulaciones'
        ]
        read_only_fields = ['creado_por', 'fecha_creacion', 'fecha_actualizacion']
    
    def validate(self, attrs):
        """Ensure fecha_cierre is after fecha_apertura (mirrors model clean())."""
        fecha_cierre = attrs.get('fecha_cierre')
        fecha_apertura = attrs.get('fecha_apertura')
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
    
    class Meta:
        model = Postulacion
        fields = [
            'id',
            'concurso',
            'usuario',
            'estado',
            'codigo_folio',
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
        ]
        read_only_fields = [
            'usuario', 'fecha_creacion', 'fecha_actualizacion', 'fecha_envio',
            'estado', 'codigo_folio', 'comentarios_admin', 'observaciones_campos', 'evaluado_por', 'fecha_evaluacion',
            'fecha_subsanacion', 'dias_restantes_subsanacion', 'fecha_limite_subsanacion'
        ]

    def get_form2a_id(self, obj):
        # Use annotated value from queryset (avoids N+1 queries)
        if hasattr(obj, '_form2a_id'):
            return obj._form2a_id
        # Fallback for non-annotated querysets
        from subvencion.models import Form2ASubmission
        form = Form2ASubmission.objects.filter(
            user=obj.usuario, 
            concurso=obj.concurso
        ).order_by('-id').first()
        return form.id if form else None

    def get_form2b_id(self, obj):
        # Use annotated value from queryset (avoids N+1 queries)
        if hasattr(obj, '_form2b_id'):
            return obj._form2b_id
        # Fallback for non-annotated querysets
        from subvencion.models import Form2BSubmission
        form = Form2BSubmission.objects.filter(
            user=obj.usuario, 
            concurso=obj.concurso
        ).order_by('-id').first()
        return form.id if form else None
    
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