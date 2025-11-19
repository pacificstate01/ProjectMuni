from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import CustomUser

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only = True, required = True, validators=[validate_password])
    password2 = serializers.CharField(write_only = True, required = True)

    class Meta:
        model = CustomUser
        fields = ('username','password','password2','email','primer_nombre',
        'segundo_nombre','primer_apellido','segundo_apellido','rut',
        'passport','telefono')
        extra_kwargs = {
            'email': {'required': True},
            'primer_nombre': {'required': True},
            'primer_apellido': {'required': True},
        }
        def validate(self, attrs):
            if attrs['password'] != attrs['password2']:
                raise serializers.ValidationError({"password": "Las contraseñas no coinciden."})
            return attrs

        def create(self, validated_data):
            validated_data.pop('password2')
            user = CustomUser.objects.create_user(**validated_data)
            return user
            
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = (
            'id', 'username', 'email', 
            'primer_nombre', 'segundo_nombre', 
            'primer_apellido', 'segundo_apellido',
            'rut', 'passport', 'telefono'
        )