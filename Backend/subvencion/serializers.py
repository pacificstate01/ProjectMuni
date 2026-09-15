import typing
from rest_framework import serializers
from .models import Form2ASubmission, Form2BSubmission, DocumentoAdjunto
from backend.models import Concurso  

class DocumentoAdjuntoSerializer(serializers.ModelSerializer):
    archivo_url = serializers.SerializerMethodField()
    tamano_mb = serializers.SerializerMethodField()

    class Meta:
        model = DocumentoAdjunto
        fields = ['id', 'postulacion', 'archivo', 'archivo_url', 'nombre_campo', 'fecha_subida', 'tamano_bytes', 'tamano_mb']
        read_only_fields = ['id', 'fecha_subida', 'tamano_bytes', 'archivo_url']

    def get_archivo_url(self, obj):
        request = self.context.get('request')
        if obj.archivo and hasattr(obj.archivo, 'url'):
            if request is not None:
                return request.build_absolute_uri(obj.archivo.url)
            return obj.archivo.url
        return None

    def get_tamano_mb(self, obj):
        if obj.tamano_bytes:
            return round(obj.tamano_bytes / (1024 * 1024), 2)
        return None

    def validate_archivo(self, value):
        # Limit to 5MB
        limit_mb = 5
        if value.size > limit_mb * 1024 * 1024:
            raise serializers.ValidationError(f"El archivo es demasiado grande. El límite es de {limit_mb}MB.")
        
        # Limit extensions
        valid_extensions = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx']
        ext = value.name.split('.')[-1].lower()
        if ext not in valid_extensions:
            raise serializers.ValidationError(f"Extensión no permitida. Formatos válidos: {', '.join(valid_extensions)}")
            
        return value



class UpsertFormSerializerMixin:
    """
    Shared create-or-update logic for Form2A/Form2B serializers.
    Subclasses must define `form_model` pointing to their model class.
    """
    form_model: typing.Any = None  # Override in subclass
    context: dict  # Type hint for the IDE/Pyright

    def get_user_name(self, obj):
        """Build full name from CustomUser's primer_nombre/primer_apellido fields."""
        if obj.user:
            nombre = obj.user.primer_nombre or ''
            apellido = obj.user.primer_apellido or ''
            full = f"{nombre} {apellido}".strip()
            return full if full else obj.user.email
        return 'Usuario Desconocido'

    def create(self, validated_data):
        request = self.context.get('request')

        if request and request.user.is_authenticated:
            validated_data['user'] = request.user
        
        if 'concurso' not in validated_data and request:
            concurso_id = request.data.get('concurso')
            if concurso_id:
                try:
                    validated_data['concurso'] = Concurso.objects.get(id=concurso_id)
                except Concurso.DoesNotExist:
                    raise serializers.ValidationError({"concurso": "Concurso no encontrado"})
        
        if 'concurso' in validated_data and 'user' in validated_data:
            existing = self.form_model.objects.filter(
                user=validated_data['user'],
                concurso=validated_data['concurso']
            ).first()
            
            if existing:
                # Security Check: Prevent modification of submitted forms
                if existing.estado not in ['borrador', 'subsanacion']:
                    raise serializers.ValidationError({"detail": "Este formulario ya ha sido enviado y no puede ser modificado."})
                    
                for key, value in validated_data.items():
                    setattr(existing, key, value)
                existing.save()
                return existing
        
        return super().create(validated_data)


class Form2ASubmissionSerializer(UpsertFormSerializerMixin, serializers.ModelSerializer):
    form_model = Form2ASubmission

    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    
    concurso_nombre = serializers.CharField(source='concurso.nombre', read_only=True)

    concurso_estado = serializers.CharField(source='concurso.estado', read_only=True)
    concurso_fecha_cierre = serializers.DateTimeField(source='concurso.fecha_cierre', read_only=True)

    class Meta:
        model = Form2ASubmission
        fields = '__all__'
        read_only_fields = ('user', 'fecha_creacion', 'fecha_actualizacion', 'evaluado_por', 'fecha_evaluacion')
    
    def validate(self, attrs):
        """Server-side validation: all paso fields must be non-empty for final submission."""
        estado = attrs.get('estado', 'borrador')
        if estado == 'enviada':
            required_steps = ['paso1_data', 'paso2_data', 'paso3_data', 'paso4_data', 'paso5_data', 'paso6_data']
            missing = [step for step in required_steps if not attrs.get(step)]
            if missing:
                raise serializers.ValidationError({
                    'detail': f"Los siguientes pasos están incompletos: {', '.join(s.replace('_data','') for s in missing)}"
                })
        return attrs


class Form2BSubmissionSerializer(UpsertFormSerializerMixin, serializers.ModelSerializer):
    form_model = Form2BSubmission

    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    
    concurso_nombre = serializers.CharField(source='concurso.nombre', read_only=True)

    concurso_estado = serializers.CharField(source='concurso.estado', read_only=True)
    concurso_fecha_cierre = serializers.DateTimeField(source='concurso.fecha_cierre', read_only=True)

    class Meta:
        model = Form2BSubmission
        fields = '__all__'
        read_only_fields = ('user', 'fecha_creacion', 'fecha_actualizacion', 'evaluado_por', 'fecha_evaluacion')
    
    def validate(self, attrs):
        """Server-side validation: all paso fields must be non-empty for final submission."""
        estado = attrs.get('estado', 'borrador')
        if estado == 'enviada':
            required_steps = ['paso1_data', 'paso2_data', 'paso3_data', 'paso4_data', 'paso5_data', 'paso6_data', 'paso7_data']
            missing = [step for step in required_steps if not attrs.get(step)]
            if missing:
                raise serializers.ValidationError({
                    'detail': f"Los siguientes pasos están incompletos: {', '.join(s.replace('_data','') for s in missing)}"
                })
        return attrs