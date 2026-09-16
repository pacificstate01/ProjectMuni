from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from .models import CustomUser
from .serializers import UserRegistrationSerializer, UserSerializer, PasswordChangeSerializer  
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.contrib.auth.hashers import make_password, check_password as hashers_check_password
from django.utils import timezone
from django.shortcuts import get_object_or_404

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AnonRateThrottle])
def register_user(request):
    serializer = UserRegistrationSerializer(data=request.data)
    if serializer.is_valid():
        # Validate password strength
        try:
            validate_password(serializer.validated_data.get('contraseña', ''))
        except DjangoValidationError as e:
            return Response(
                {'errors': {'contraseña': e.messages[0]}, 'message': 'Contraseña no cumple requisitos'},
                status=status.HTTP_400_BAD_REQUEST
            )
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response({
            'user': UserSerializer(user).data,
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }, status=status.HTTP_201_CREATED)

    clean_errors = {}
    for field, messages in serializer.errors.items():
        if isinstance(messages,list) and messages:
            clean_errors[field] = messages[0]
        else:
            clean_errors[field] = str(messages)

    return Response({
        'errors': clean_errors,
        'message': 'Registro fallido'
    }, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_current_user(request):
    serializer = UserSerializer(request.user)
    return Response(serializer.data)

@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def update_user_profile(request):
    user = request.user
    serializer = UserSerializer(user, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password(request):
    user = request.user
    serializer = PasswordChangeSerializer(data=request.data)
    if serializer.is_valid():
        if not user.check_password(serializer.validated_data['current_password']):
            return Response(
                {"current_password": ["Contraseña actual incorrecta."]},
                status=status.HTTP_400_BAD_REQUEST
            )
        user.set_password(serializer.validated_data['new_password'])
        user.must_change_password = False
        user.save()
        return Response({"detail": "Contraseña actualizada correctamente."})
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_inspector(request):
    if not request.user.is_inspector or not request.user.can_create_admins:
        return Response(
            {'error': 'No tiene permisos para crear inspectores'},
            status=status.HTTP_403_FORBIDDEN
        )
    required_fields = ['email', 'password', 'rut', 'primer_nombre', 'primer_apellido']
    for field in required_fields:
        if field not in request.data:
            return Response(
                {'error': f'Campo requerido: {field}'},
                status=status.HTTP_400_BAD_REQUEST
            )

    # Validate password strength against Django validators
    try:
        validate_password(request.data['password'])
    except DjangoValidationError as e:
        return Response(
            {'error': e.messages[0] if e.messages else 'Contraseña no cumple los requisitos de seguridad'},
            status=status.HTTP_400_BAD_REQUEST
        )
    if CustomUser.objects.filter(email=request.data['email']).exists():
        return Response(
            {'error': 'Ya existe un usuario con este email'},
            status=status.HTTP_400_BAD_REQUEST
        )
    rut = request.data['rut']
    rut_verificador = request.data.get('rut_verificador', '')
    rut_completo = f"{rut}{rut_verificador}" if rut_verificador else rut
    if CustomUser.objects.filter(rut_completo=rut_completo).exists():
        return Response(
            {'error': 'Ya existe un usuario con este RUT'},
            status=status.HTTP_400_BAD_REQUEST
        )
    inspector_data = {
        'username': rut_completo,
        'email': request.data['email'],
        'password': request.data['password'],
        'rut': rut,
        'rut_verificador': rut_verificador,
        'rut_completo': rut_completo,
        'primer_nombre': request.data['primer_nombre'],
        'primer_apellido': request.data['primer_apellido'],
        'is_inspector': True,
        'can_create_admins': request.data.get('can_create_admins', False),
        'created_by': request.user,
        'must_change_password': True,
    }
    try:
        user = CustomUser.objects.create_user(**inspector_data)
        return Response({
            'message': 'Inspector creado exitosamente',
            'inspector': {
                'id': user.id,
                'email': user.email,
                'rut_completo': user.rut_completo,
                'primer_nombre': user.primer_nombre,
                'primer_apellido': user.primer_apellido,
                'can_create_admins': user.can_create_admins,
            }
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response(
            {'error': f'Error al crear inspector: {str(e)}'},
            status=status.HTTP_400_BAD_REQUEST
        )

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def list_inspectors(request):
    if not request.user.is_inspector or not request.user.can_create_admins:
        return Response(
            {'error': 'No tiene permisos de inspector'},
            status=status.HTTP_403_FORBIDDEN
        )
    inspectors = CustomUser.objects.filter(is_inspector=True)
    serializer = UserSerializer(inspectors, many=True)
    return Response(serializer.data)

import logging
logger = logging.getLogger(__name__)

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AnonRateThrottle])
def admin_login(request):
    email = request.data.get('email', '').strip()
    rut = request.data.get('rut', '').strip()
    password = request.data.get('password')
    
    logger.warning(f"DEBUG LOGIN - Email: '{email}', RUT: '{rut}', Password: '{password}'")

    user = None
    if email:
        try:
            user = CustomUser.objects.get(email__iexact=email)
            logger.warning(f"DEBUG LOGIN - User by email found: {user.email}")
        except CustomUser.DoesNotExist:
            logger.warning("DEBUG LOGIN - User by email not found")
            pass
    elif rut:
        try:
            user = CustomUser.objects.get(rut_completo__iexact=rut)
        except CustomUser.DoesNotExist:
            print("DEBUG LOGIN - User by RUT not found")
            pass

    # Timing-safe: always perform a password check to prevent user enumeration
    if user is None or not user.is_inspector:
        # Dummy check so response time is constant whether user exists or not
        hashers_check_password(password or '', make_password('dummy-constant-salt'))
        return Response(
            {'error': 'Credenciales inválidas o usuario no es inspector'},
            status=status.HTTP_401_UNAUTHORIZED
        )

    if not user.is_active:
        return Response(
            {'error': 'Esta cuenta ha sido deshabilitada. Contacte al administrador.'},
            status=status.HTTP_403_FORBIDDEN
        )

    if user.check_password(password):
        user.last_login = timezone.now()
        user.save(update_fields=['last_login'])
        refresh = RefreshToken.for_user(user)
        return Response({
            'user': {
                'id': user.id,
                'email': user.email,
                'primer_nombre': user.primer_nombre,
                'primer_apellido': user.primer_apellido,
                'rut_completo': user.rut_completo,
                'is_inspector': user.is_inspector,
                'can_create_admins': user.can_create_admins,
                'is_superuser': user.is_superuser,
                'must_change_password': user.must_change_password,
            },
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        })

    return Response(
        {'error': 'Credenciales inválidas o usuario no es inspector'},
        status=status.HTTP_401_UNAUTHORIZED
    )

@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def toggle_inspector_status(request, inspector_id):
    if not request.user.is_inspector or not request.user.can_create_admins:
        return Response(
            {'error': 'No tiene permisos para gestionar inspectores'}, 
            status=status.HTTP_403_FORBIDDEN
        )

    inspector_to_update = get_object_or_404(CustomUser, id=inspector_id)


    if inspector_to_update.is_superuser and not request.user.is_superuser:
        return Response({'error': 'No tienes permisos para modificar un Super Admin'}, status=403)
    
    
    if inspector_to_update.id == request.user.id:
        return Response(
            {'error': 'No puede deshabilitar su propia cuenta'}, 
            status=status.HTTP_400_BAD_REQUEST
        )

    previous_status = inspector_to_update.is_active
    inspector_to_update.is_active = not previous_status
    inspector_to_update.save()
    action = "activada" if inspector_to_update.is_active else "deshabilitada"
    return Response({
        'message': f'Cuenta {action} exitosamente',
        'is_active': inspector_to_update.is_active,
        'id': inspector_to_update.id
    }, status=status.HTTP_200_OK)

