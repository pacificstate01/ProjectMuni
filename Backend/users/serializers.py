# users/serializers.py
from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import CustomUser

class UserRegistrationSerializer(serializers.ModelSerializer):
    contraseña = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    repetir_contraseña = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = CustomUser
        fields = (
            'username', 'contraseña', 'repetir_contraseña', 'email',
            'identification_type', 'rut', 'rut_verificador', 'rut_completo', 'passport',
            'person_type', 'primer_nombre', 'segundo_nombre',
            'primer_apellido', 'segundo_apellido', 'razon_social'
        )
        extra_kwargs = {
            'email': {'required': True},
        }

    def validate(self, attrs):
        # Password validation
        if attrs['contraseña'] != attrs['repetir_contraseña']:
            raise serializers.ValidationError({"contraseña": "Las contraseñas no coinciden."})
        
        # Identification validation
        identification_type = attrs.get('identification_type')
        
        if identification_type == 'rut':
            if not attrs.get('rut'):
                raise serializers.ValidationError({"rut": "RUT requerido"})
            if not attrs.get('rut_verificador'):
                raise serializers.ValidationError({"rut_verificador": "Dígito verificador requerido"})
            # Create rut_completo for RUT
            attrs['rut_completo'] = f"{attrs['rut']}{attrs['rut_verificador']}"
        elif identification_type == 'passport':
            if not attrs.get('passport'):
                raise serializers.ValidationError({"passport": "Pasaporte requerido"})
            # For passport, use passport as rut_completo for login purposes
            attrs['rut_completo'] = attrs['passport']
        
        # Person type validation
        person_type = attrs.get('person_type')
        
        if person_type == 'natural':
            if not attrs.get('primer_nombre'):
                raise serializers.ValidationError({"primer_nombre": "Primer nombre requerido"})
            if not attrs.get('primer_apellido'):
                raise serializers.ValidationError({"primer_apellido": "Primer apellido requerido"})
            if not attrs.get('segundo_apellido'):
                raise serializers.ValidationError({"segundo_apellido": "Segundo apellido requerido"})
            # Clear razon_social for persona natural
            attrs['razon_social'] = None
        else:  # juridica
            if not attrs.get('razon_social'):
                raise serializers.ValidationError({"razon_social": "Razón social requerida"})
            # Clear personal names for persona juridica
            attrs['primer_nombre'] = None
            attrs['segundo_nombre'] = None
            attrs['primer_apellido'] = None
            attrs['segundo_apellido'] = None
        
        return attrs

    def create(self, validated_data):
        print("=== SERIALIZER CREATE DEBUG ===")
        print("Validated data:", validated_data)
        print("primer_nombre:", validated_data.get('primer_nombre'))
        print("primer_apellido:", validated_data.get('primer_apellido')) 
        print("segundo_apellido:", validated_data.get('segundo_apellido'))
        print("=============================")
        
        # Remove password fields before creating the user
        password = validated_data.pop('contraseña')
        validated_data.pop('repetir_contraseña')
        
        # Set username to email if not provided
        if not validated_data.get('username'):
            validated_data['username'] = validated_data['email']
        
        # Create the user
        user = CustomUser.objects.create_user(
            password=password,
            **validated_data
        )
        return user

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = (
            'id', 'username', 'email',
            'identification_type', 'rut', 'rut_verificador', 'rut_completo', 'passport',
            'person_type', 'primer_nombre', 'segundo_nombre',
            'primer_apellido', 'segundo_apellido', 'razon_social'
        )
        read_only_fields = (
            'id', 'username', 'identification_type', 'person_type', 
            'rut', 'rut_verificador', 'rut_completo', 'passport', 'razon_social'
        )

class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, validators=[validate_password])
    confirm_password = serializers.CharField(required=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({"new_password": "Las contraseñas no coinciden."})
        return attrs