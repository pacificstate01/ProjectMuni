from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import CustomUser


def _validate_rut_dv(rut_num, dv):
    """Validates Chilean RUT check digit (dígito verificador)."""
    try:
        rut_int = int(rut_num)
    except (ValueError, TypeError):
        return False
    total = 0
    factor = 2
    for digit in reversed(str(rut_int)):
        total += int(digit) * factor
        factor = factor + 1 if factor < 7 else 2
    remainder = 11 - (total % 11)
    expected = 'k' if remainder == 10 else ('0' if remainder == 11 else str(remainder))
    return str(dv).lower() == expected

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
            # username is auto-generated in create(), so don't require it at input
            # and override the default English unique error message
            'username': {
                'required': False,
                'validators': [],
            },
            'rut_completo': {
                'validators': [],
            },
        }

    def validate(self, attrs):
     
        if attrs['contraseña'] != attrs['repetir_contraseña']:
            raise serializers.ValidationError({"contraseña": "Las contraseñas no coinciden."})
        

        identification_type = attrs.get('identification_type')
        
        if identification_type == 'rut':
            if not attrs.get('rut'):
                raise serializers.ValidationError({"rut": "RUT requerido"})
            if not attrs.get('rut_verificador'):
                raise serializers.ValidationError({"rut_verificador": "Dígito verificador requerido"})
            if not _validate_rut_dv(attrs['rut'], attrs['rut_verificador']):
                raise serializers.ValidationError({"rut": "El RUT ingresado no es válido (dígito verificador incorrecto)."})
            attrs['rut_completo'] = f"{attrs['rut']}{attrs['rut_verificador']}"
        elif identification_type == 'passport':
            if not attrs.get('passport'):
                raise serializers.ValidationError({"passport": "Pasaporte requerido"})
            attrs['rut_completo'] = attrs['passport']

        # --- Early duplicate checks with user-friendly Spanish messages ---
        rut_completo = attrs.get('rut_completo')
        if rut_completo and CustomUser.objects.filter(rut_completo=rut_completo).exists():
            id_label = "RUT" if identification_type == 'rut' else "Pasaporte"
            raise serializers.ValidationError({
                "rut": f"Ya existe un usuario registrado con este {id_label}."
            })

        email = attrs.get('email', '').lower()
        if email and CustomUser.objects.filter(email=email).exists():
            raise serializers.ValidationError({
                "email": "Ya existe un usuario registrado con este correo electrónico."
            })
      
        person_type = attrs.get('person_type')
        
        if person_type == 'natural':
            if not attrs.get('primer_nombre'):
                raise serializers.ValidationError({"primer_nombre": "Primer nombre requerido"})
            if not attrs.get('primer_apellido'):
                raise serializers.ValidationError({"primer_apellido": "Primer apellido requerido"})
            if not attrs.get('segundo_apellido'):
                raise serializers.ValidationError({"segundo_apellido": "Segundo apellido requerido"})
           
            attrs['razon_social'] = None
        else:  
            if not attrs.get('razon_social'):
                raise serializers.ValidationError({"razon_social": "Razón social requerida"})
            attrs['primer_nombre'] = None
            attrs['segundo_nombre'] = None
            attrs['primer_apellido'] = None
            attrs['segundo_apellido'] = None
        
        # Normalize email to lowercase (#9)
        if 'email' in attrs:
            attrs['email'] = attrs['email'].lower()
        
        return attrs

    def create(self, validated_data):
        password = validated_data.pop('contraseña')
        validated_data.pop('repetir_contraseña')
        
        if not validated_data.get('username'):
            validated_data['username'] = validated_data.get('rut_completo', validated_data['email'])
        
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
            'primer_apellido', 'segundo_apellido', 'razon_social','is_active', 'can_create_admins','is_inspector','is_superuser', 'must_change_password'
        )
        read_only_fields = (
            'id', 'username', 'identification_type', 'person_type', 
            'rut', 'rut_verificador', 'rut_completo', 'passport', 'razon_social',
            'is_active', 'can_create_admins', 'is_inspector', 'is_superuser', 'must_change_password'
        )

    def validate_email(self, value):
        value = value.strip().lower()
        others = CustomUser.objects.filter(email__iexact=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError('Ya existe un usuario registrado con este correo electrónico.')
        return value

class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, validators=[validate_password])
    confirm_password = serializers.CharField(required=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({"new_password": "Las contraseñas no coinciden."})
        if attrs['current_password'] == attrs['new_password']:
            raise serializers.ValidationError({"new_password": "La nueva contraseña debe ser diferente a la actual."})
        return attrs