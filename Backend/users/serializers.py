import re

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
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

# Messages for the registration form (Spanish, never the model's internal name)
EMAIL_REPETIDO = 'Ya existe una cuenta con este correo electrónico. Si es tuya, inicia sesión o recupera tu contraseña.'
RUT_REPETIDO = 'Ya existe una cuenta con este RUT. Si es tuya, inicia sesión o recupera tu contraseña.'
PASAPORTE_REPETIDO = 'Ya existe una cuenta con este pasaporte. Si es tuya, inicia sesión o recupera tu contraseña.'
NOMBRE_RE = re.compile(r"^[A-Za-zÁÉÍÓÚáéíóúÑñÜü' .-]+$")
# A passport number has 8 or 9 letters and digits (the ICAO standard reserves 9)
PASAPORTE_RE = re.compile(r'^[A-Za-z0-9]{8,9}$')
PASAPORTE_INVALIDO = 'El pasaporte debe tener 8 o 9 letras o números, sin espacios.'


def normalizar_rut(cuerpo, dv):
    """Body digits + uppercase check digit, as rut_completo is stored ("12345678K")."""
    return f"{re.sub(r'[^0-9]', '', str(cuerpo or ''))}{str(dv or '').strip().upper()}"


def email_registrado(email):
    return bool(email) and CustomUser.objects.filter(email__iexact=email.strip()).exists()


def identificacion_registrada(rut_completo):
    return bool(rut_completo) and CustomUser.objects.filter(rut_completo__iexact=rut_completo).exists()


class UserRegistrationSerializer(serializers.ModelSerializer):
    """
    Applicant sign-up. All the problems are reported at once, each under its
    field, so the form can show them together. RUT (or passport) and email
    can't belong to another account.
    """
    contraseña = serializers.CharField(write_only=True, required=True, error_messages={
        'required': 'Ingresa una contraseña.', 'blank': 'Ingresa una contraseña.'})
    repetir_contraseña = serializers.CharField(write_only=True, required=True, error_messages={
        'required': 'Repite la contraseña.', 'blank': 'Repite la contraseña.'})
    # Plain text here: its format is checked in validate(), together with the other fields
    email = serializers.CharField(required=True, max_length=254, error_messages={
        'required': 'Ingresa tu correo electrónico.', 'blank': 'Ingresa tu correo electrónico.'})

    class Meta:
        model = CustomUser
        fields = (
            'username', 'contraseña', 'repetir_contraseña', 'email',
            'identification_type', 'rut', 'rut_verificador', 'rut_completo', 'passport',
            'person_type', 'primer_nombre', 'segundo_nombre',
            'primer_apellido', 'segundo_apellido', 'razon_social'
        )
        extra_kwargs = {
            # username is generated in create()
            'username': {'required': False, 'validators': []},
            'rut_completo': {'validators': []},
        }

    def validate(self, attrs):
        errores = {}

        # Identification: RUT with a valid check digit, or a passport; never another account's
        if attrs.get('identification_type', 'rut') == 'rut':
            cuerpo = re.sub(r'[^0-9]', '', str(attrs.get('rut') or ''))
            dv = str(attrs.get('rut_verificador') or '').strip().upper()
            if not cuerpo:
                errores['rut'] = 'Ingresa tu RUT.'
            elif not 7 <= len(cuerpo) <= 8:
                errores['rut'] = 'El RUT debe tener 7 u 8 dígitos antes del guion.'
            elif not dv or not _validate_rut_dv(cuerpo, dv):
                errores['rut'] = 'El RUT no es válido: revisa el dígito verificador.'
            else:
                attrs['rut'], attrs['rut_verificador'] = cuerpo, dv
                attrs['rut_completo'] = normalizar_rut(cuerpo, dv)
                if identificacion_registrada(attrs['rut_completo']):
                    errores['rut'] = RUT_REPETIDO
            attrs['passport'] = None
        else:
            pasaporte = str(attrs.get('passport') or '').strip().upper()
            if not pasaporte:
                errores['passport'] = 'Ingresa tu número de pasaporte.'
            elif not PASAPORTE_RE.match(pasaporte):
                errores['passport'] = PASAPORTE_INVALIDO
            else:
                attrs['passport'] = attrs['rut_completo'] = pasaporte
                if identificacion_registrada(pasaporte):
                    errores['passport'] = PASAPORTE_REPETIDO
            attrs['rut'] = attrs['rut_verificador'] = None

        # Names
        if attrs.get('person_type', 'natural') == 'natural':
            for campo, texto in (('primer_nombre', 'tu primer nombre'), ('primer_apellido', 'tu primer apellido'),
                                 ('segundo_apellido', 'tu segundo apellido')):
                valor = str(attrs.get(campo) or '').strip()
                if not valor:
                    errores[campo] = f'Ingresa {texto}.'
                elif not NOMBRE_RE.match(valor):
                    errores[campo] = 'Usa solo letras.'
                attrs[campo] = valor
            segundo = str(attrs.get('segundo_nombre') or '').strip()
            if segundo and not NOMBRE_RE.match(segundo):
                errores['segundo_nombre'] = 'Usa solo letras.'
            attrs['segundo_nombre'] = segundo or None
            attrs['razon_social'] = None
        else:
            razon = str(attrs.get('razon_social') or '').strip()
            if not razon:
                errores['razon_social'] = 'Ingresa la razón social de la organización.'
            attrs['razon_social'] = razon
            attrs['primer_nombre'] = attrs['segundo_nombre'] = None
            attrs['primer_apellido'] = attrs['segundo_apellido'] = None

        # Email: valid, stored in lowercase and unique without caring about capitals (not the
        # automatic "Ya existe custom user con este email.")
        attrs['email'] = attrs['email'].strip().lower()
        try:
            validate_email(attrs['email'])
        except DjangoValidationError:
            errores['email'] = 'Ingresa un correo electrónico válido (ej: nombre@correo.cl).'
        else:
            if email_registrado(attrs['email']):
                errores['email'] = EMAIL_REPETIDO

        # Password: the same rules as everywhere (settings.AUTH_PASSWORD_VALIDATORS)
        if attrs['contraseña'] != attrs['repetir_contraseña']:
            errores['repetir_contraseña'] = 'Las contraseñas no coinciden.'
        try:
            candidato = CustomUser(email=attrs['email'], primer_nombre=attrs.get('primer_nombre'),
                                   primer_apellido=attrs.get('primer_apellido'), username=attrs.get('rut_completo') or '')
            validate_password(attrs['contraseña'], user=candidato)
        except DjangoValidationError as e:
            errores['contraseña'] = ' '.join(e.messages)

        if errores:
            raise serializers.ValidationError(errores)
        return attrs

    def create(self, validated_data):
        password = validated_data.pop('contraseña')
        validated_data.pop('repetir_contraseña')
        if not validated_data.get('username'):
            validated_data['username'] = validated_data.get('rut_completo') or validated_data['email']
        try:
            with transaction.atomic():
                return CustomUser.objects.create_user(password=password, **validated_data)
        except IntegrityError:
            # Two sign-ups with the same data at the same moment: the database catches the second one
            if email_registrado(validated_data['email']):
                raise serializers.ValidationError({'email': EMAIL_REPETIDO})
            campo = 'rut' if validated_data.get('identification_type', 'rut') == 'rut' else 'passport'
            raise serializers.ValidationError({campo: RUT_REPETIDO if campo == 'rut' else PASAPORTE_REPETIDO})


NOMBRES = ('primer_nombre', 'segundo_nombre', 'primer_apellido', 'segundo_apellido')


class UserSerializer(serializers.ModelSerializer):
    """
    The account as the app reads it, and "Mi cuenta" (update_user_profile). An
    update follows the sign-up's rules: names with letters only, a natural
    person can't erase the first name or the surnames the sign-up asked for,
    and the email is valid, stored in lowercase and no other account's.
    """
    # Plain text: its format is checked in validate_email(), with the sign-up's message
    email = serializers.CharField(max_length=254, required=False, error_messages={
        'blank': 'Ingresa tu correo electrónico.'})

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
        try:
            validate_email(value)
        except DjangoValidationError:
            raise serializers.ValidationError('Ingresa un correo electrónico válido (ej: nombre@correo.cl).')
        others = CustomUser.objects.filter(email__iexact=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError('Ya existe otra cuenta con este correo electrónico.')
        return value

    def validate(self, attrs):
        user = self.instance
        if user is None:
            return attrs
        if user.person_type != 'natural':
            # A legal person has no names here (the sign-up leaves them empty)
            for campo in NOMBRES:
                attrs.pop(campo, None)
            return attrs
        obligatorios = {'primer_nombre': 'tu primer nombre', 'primer_apellido': 'tu primer apellido'}
        if not (user.is_inspector or user.is_superuser):
            obligatorios['segundo_apellido'] = 'tu segundo apellido'  # asked at sign-up
        errores = {}
        for campo in NOMBRES:
            if campo not in attrs:
                continue
            valor = str(attrs[campo] or '').strip()
            if not valor and campo in obligatorios:
                errores[campo] = f'Ingresa {obligatorios[campo]}.'
            elif valor and not NOMBRE_RE.match(valor):
                errores[campo] = 'Usa solo letras en los nombres y apellidos.'
            attrs[campo] = valor or None
        if errores:
            raise serializers.ValidationError(errores)
        return attrs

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