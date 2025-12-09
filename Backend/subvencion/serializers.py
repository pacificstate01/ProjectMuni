from rest_framework import serializers
from .models import Form2ASubmission, Form2BSubmission
from backend.models import Concurso  # Import Concurso

class Form2ASubmissionSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    
    # ADD THESE: Concurso related fields
    concurso_nombre = serializers.CharField(source='concurso.nombre', read_only=True)
    concurso_fondo = serializers.CharField(source='concurso.fondo', read_only=True)
    concurso_estado = serializers.CharField(source='concurso.estado', read_only=True)
    concurso_fecha_cierre = serializers.DateTimeField(source='concurso.fecha_cierre', read_only=True)

    class Meta:
        model = Form2ASubmission
        fields = '__all__'
        read_only_fields = ('user', 'fecha_creacion', 'fecha_actualizacion', 'evaluado_por', 'fecha_evaluacion')
    
    def create(self, validated_data):
        # Get request context
        request = self.context.get('request')
        
        # Set user from request
        if request and request.user.is_authenticated:
            validated_data['user'] = request.user
        
        # Check if concurso is provided
        if 'concurso' not in validated_data and request:
            concurso_id = request.data.get('concurso')
            if concurso_id:
                try:
                    validated_data['concurso'] = Concurso.objects.get(id=concurso_id)
                except Concurso.DoesNotExist:
                    raise serializers.ValidationError({"concurso": "Concurso no encontrado"})
        
        # Check for existing submission for this user and concurso
        if 'concurso' in validated_data and 'user' in validated_data:
            existing = Form2ASubmission.objects.filter(
                user=validated_data['user'],
                concurso=validated_data['concurso']
            ).first()
            
            if existing:
                # Update existing record
                for key, value in validated_data.items():
                    setattr(existing, key, value)
                existing.save()
                return existing
        
        return super().create(validated_data)


class Form2BSubmissionSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    
    # ADD THESE: Concurso related fields
    concurso_nombre = serializers.CharField(source='concurso.nombre', read_only=True)
    concurso_fondo = serializers.CharField(source='concurso.fondo', read_only=True)
    concurso_estado = serializers.CharField(source='concurso.estado', read_only=True)
    concurso_fecha_cierre = serializers.DateTimeField(source='concurso.fecha_cierre', read_only=True)

    class Meta:
        model = Form2BSubmission
        fields = '__all__'
        read_only_fields = ('user', 'fecha_creacion', 'fecha_actualizacion', 'evaluado_por', 'fecha_evaluacion')
    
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
            existing = Form2BSubmission.objects.filter(
                user=validated_data['user'],
                concurso=validated_data['concurso']
            ).first()
            
            if existing:
                for key, value in validated_data.items():
                    setattr(existing, key, value)
                existing.save()
                return existing
        
        return super().create(validated_data)