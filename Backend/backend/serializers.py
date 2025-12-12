from rest_framework import serializers
from .models import Concurso, Postulacion
from django.contrib.auth import get_user_model

User = get_user_model()

class ConcursoSerializer(serializers.ModelSerializer):
    creado_por_nombre = serializers.SerializerMethodField()
    activo = serializers.BooleanField(read_only=True)
    total_postulaciones = serializers.IntegerField(read_only=True)
    
    class Meta:
        model = Concurso
        fields = [
            'id',
            'nombre',
            'descripcion',
            'fondo',
            'fecha_apertura',
            'fecha_cierre',
            'estado',
            'creado_por_nombre',
            'fecha_creacion',
            'activo',
            'total_postulaciones'
        ]
        read_only_fields = ['creado_por', 'fecha_creacion', 'fecha_actualizacion']
    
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
    concurso_fondo = serializers.CharField(source='concurso.fondo', read_only=True)
    completa = serializers.BooleanField(read_only=True)
    puede_enviar = serializers.BooleanField(read_only=True)
    form2a_id = serializers.SerializerMethodField()
    form2b_id = serializers.SerializerMethodField()
    # FIX FOR DASHBOARD: Map 'fecha_envio' to 'fecha_postulacion'
    # This ensures your React code: new Date(postulacion.fecha_postulacion) works.
    fecha_postulacion = serializers.DateTimeField(source='fecha_envio', read_only=True)
    
    class Meta:
        model = Postulacion
        fields = [
            'id',
            'concurso',
            'usuario',
            'estado',
            'form2a_completado',
            'form2b_completado',
            'form2a_fecha_completado',
            'form2b_fecha_completado',
            'fecha_creacion',
            'fecha_envio',
            'fecha_postulacion', # <--- Added this field
            'usuario_email',
            'usuario_nombre',
            'concurso_nombre',
            'concurso_fondo',
            'completa',
            'puede_enviar',
            'form2a_id', # <--- Add here
            'form2b_id'
        ]
        read_only_fields = ['usuario', 'fecha_creacion', 'fecha_actualizacion', 'fecha_envio']
    def get_form2a_id(self, obj):
        # We find the form linked to this user and contest
        # Note: Ideally you'd link them via ForeignKey, but looking them up works too
        from subvencion.models import Form2ASubmission # Import inside method to avoid circular import
        form = Form2ASubmission.objects.filter(user=obj.usuario, concurso=obj.concurso).first()
        return form.id if form else None

    def get_form2b_id(self, obj):
        from subvencion.models import Form2BSubmission
        form = Form2BSubmission.objects.filter(user=obj.usuario, concurso=obj.concurso).first()
        return form.id if form else None
    
    def get_usuario_nombre(self, obj):
        if obj.usuario:
            # Safer way to handle names (avoids "None None" if name is missing)
            nombre = obj.usuario.primer_nombre or ""
            apellido = obj.usuario.primer_apellido or ""
            full_name = f"{nombre} {apellido}".strip()
            return full_name if full_name else obj.usuario.email
        return "Usuario Desconocido"
    
    def create(self, validated_data):
        # NOTE: This logic is good for safety, but remember our 
        # 'submit_postulacion' view handles the actual creation now.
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