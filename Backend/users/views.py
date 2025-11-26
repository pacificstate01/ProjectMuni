#users/views.py
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from .models import CustomUser
from .serializers import UserRegistrationSerializer, UserSerializer,PasswordChangeSerializer  
from django.utils import timezone


@api_view(['POST'])
@permission_classes([AllowAny])
def register_user(request):
    serializer = UserRegistrationSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        
        # Generate tokens for auto-login after registration
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'user': UserSerializer(user).data,
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }, status=status.HTTP_201_CREATED)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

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
        # Check current password
        if not user.check_password(serializer.validated_data['current_password']):
            return Response(
                {"current_password": ["Contraseña actual incorrecta."]},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Set new password
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        
        return Response({"detail": "Contraseña actualizada correctamente."})
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_inspector(request):
    """Create inspector - only admins who can_create_admins can do this"""
    if not request.user.is_inspector or not request.user.can_create_admins:
        return Response(
            {'error': 'No tiene permisos para crear inspectores'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    # Simple validation
    required_fields = ['email', 'password', 'rut', 'primer_nombre', 'primer_apellido']
    for field in required_fields:
        if field not in request.data:
            return Response(
                {'error': f'Campo requerido: {field}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    # Check if user already exists
    if CustomUser.objects.filter(email=request.data['email']).exists():
        return Response(
            {'error': 'Ya existe un usuario con este email'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Build rut_completo properly
    rut = request.data['rut']
    rut_verificador = request.data.get('rut_verificador', '')
    rut_completo = f"{rut}{rut_verificador}" if rut_verificador else rut
    
    if CustomUser.objects.filter(rut_completo=rut_completo).exists():
        return Response(
            {'error': 'Ya existe un usuario con este RUT'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Create the inspector
    inspector_data = {
        'username': request.data['email'],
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
    """List all inspectors"""
    if not request.user.is_inspector:
        return Response(
            {'error': 'No tiene permisos de inspector'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    inspectors = CustomUser.objects.filter(is_inspector=True)
    serializer = UserSerializer(inspectors, many=True)
    return Response(serializer.data)
@api_view(['POST'])
@permission_classes([AllowAny])
def admin_login(request):
    """
    Admin/inspector login endpoint
    Only allows users with is_inspector=True to login
    """
    email = request.data.get('email')
    rut = request.data.get('rut')
    password = request.data.get('password')
    
    # Try to find user by email or RUT
    user = None
    if email:
        try:
            user = CustomUser.objects.get(email=email)
        except CustomUser.DoesNotExist:
            pass
    elif rut:
        try:
            user = CustomUser.objects.get(rut_completo=rut)
        except CustomUser.DoesNotExist:
            pass
    
    # Check if user exists and is an inspector
    if user and user.is_inspector:
        # Verify password
        if user.check_password(password):
            # Update last login
            user.last_login = timezone.now()
            user.save()
            
            # Generate tokens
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
                },
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            })
    
    return Response(
        {'error': 'Credenciales inválidas o usuario no es inspector'},
        status=status.HTTP_401_UNAUTHORIZED
    )