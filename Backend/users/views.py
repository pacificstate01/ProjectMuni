from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import AnonRateThrottle
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.contrib.auth import authenticate
from django.db import transaction
from . import auditoria, bloqueo
from .models import CustomUser, RegistroCuentaPersonal
from .serializers import (
    UserRegistrationSerializer, UserSerializer, PasswordChangeSerializer,
    _validate_rut_dv, email_registrado, identificacion_registrada, normalizar_rut,
)
import re
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.contrib.auth.hashers import make_password, check_password as hashers_check_password
from django.utils import timezone
from django.shortcuts import get_object_or_404

class LoginRateThrottle(AnonRateThrottle):
    scope = 'login'


class PasswordResetRateThrottle(AnonRateThrottle):
    scope = 'password_reset'


class ThrottledTokenObtainPairView(TokenObtainPairView):
    """Applicant login, limited per IP and per account (bloqueo) against password guessing."""
    throttle_classes = [LoginRateThrottle]

    def post(self, request, *args, **kwargs):
        identificador = request.data.get('username', '')
        espera = bloqueo.segundos_bloqueado(identificador)
        if espera:
            return bloqueo.respuesta_bloqueo(espera)
        try:
            response = super().post(request, *args, **kwargs)
        except AuthenticationFailed:
            # Wrong RUT or password: SimpleJWT raises it, DRF turns it into the 401
            bloqueo.registrar_fallo(identificador)
            raise
        if response.status_code == status.HTTP_200_OK:
            bloqueo.limpiar(identificador)
        return response


def _jefes_activos():
    """The Inspector Jefe accounts in use. The superadmin (support account) doesn't count."""
    return CustomUser.objects.filter(is_inspector=True, can_create_admins=True, is_superuser=False, is_active=True)


def _es_jefe(user):
    return user.can_create_admins and not user.is_superuser


def _tokens_para(user):
    refresh = RefreshToken.for_user(user)
    return {'refresh': str(refresh), 'access': str(refresh.access_token)}


def _cerrar_todas_las_sesiones(user):
    """Blacklists every refresh token issued to the user."""
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


@api_view(['POST'])
@authentication_classes([])  # an old token in the browser must not block it
@permission_classes([AllowAny])
@throttle_classes([LoginRateThrottle])
def register_user(request):
    serializer = UserRegistrationSerializer(data=request.data)
    if serializer.is_valid():
        try:
            user = serializer.save()
        except ValidationError as e:  # same data registered at the same moment
            return Response({'errors': {k: v[0] if isinstance(v, list) else str(v) for k, v in e.detail.items()},
                             'message': 'Revisa los datos marcados.'}, status=status.HTTP_400_BAD_REQUEST)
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
        'message': 'Revisa los datos marcados.'
    }, status=status.HTTP_400_BAD_REQUEST)


class DisponibilidadRateThrottle(AnonRateThrottle):
    scope = 'disponibilidad'


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([DisponibilidadRateThrottle])
def disponibilidad_registro(request):
    """
    While filling the sign-up form: is this email / RUT / passport free?
    ?email=...  ?rut=12345678&dv=K  ?passport=...  ->  {"email": {"disponible": false, "mensaje": "..."}}
    The registration itself checks again; this only warns early.
    """
    from .serializers import (EMAIL_REPETIDO, PASAPORTE_REPETIDO, RUT_REPETIDO, email_registrado,
                              identificacion_registrada, normalizar_rut)

    respuesta = {}
    email = (request.query_params.get('email') or '').strip()
    if email:
        ocupado = email_registrado(email)
        respuesta['email'] = {'disponible': not ocupado, 'mensaje': EMAIL_REPETIDO if ocupado else ''}
    rut = request.query_params.get('rut')
    if rut:
        ocupado = identificacion_registrada(normalizar_rut(rut, request.query_params.get('dv')))
        respuesta['rut'] = {'disponible': not ocupado, 'mensaje': RUT_REPETIDO if ocupado else ''}
    pasaporte = (request.query_params.get('passport') or '').strip()
    if pasaporte:
        ocupado = identificacion_registrada(pasaporte.upper())
        respuesta['passport'] = {'disponible': not ocupado, 'mensaje': PASAPORTE_REPETIDO if ocupado else ''}
    return Response(respuesta)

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
        # Old tokens stop working (CHECK_REVOKE_TOKEN): close other sessions and
        # hand this session a fresh pair
        _cerrar_todas_las_sesiones(user)
        return Response({"detail": "Contraseña actualizada correctamente.", **_tokens_para(user)})
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_inspector(request):
    """
    The Inspector Jefe creates revisores. Only the superadmin creates the
    Inspector Jefe, and only while there is no other active one.
    """
    if not request.user.is_superuser and not (request.user.is_inspector and request.user.can_create_admins):
        return Response(
            {'error': 'No tiene permisos para crear revisores.'},
            status=status.HTTP_403_FORBIDDEN
        )
    crear_jefe = request.data.get('can_create_admins') in (True, 'true', 'True', '1', 1)
    if crear_jefe and not request.user.is_superuser:
        return Response({'error': 'Solo el superadministrador puede crear al Inspector Jefe.'},
                        status=status.HTTP_403_FORBIDDEN)
    if crear_jefe and _jefes_activos().exists():
        return Response({'error': 'Ya hay un Inspector Jefe activo. Para reemplazarlo, deshabilítelo primero.'},
                        status=status.HTTP_400_BAD_REQUEST)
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
    # Email and RUT are checked and stored as in an applicant's sign-up
    # (users.serializers): lowercase email, unique whatever its capitals; a RUT of
    # 7 or 8 digits with the check digit typed in the form, stored as "12345678K".
    email = str(request.data['email'] or '').strip().lower()
    try:
        validate_email(email)
    except DjangoValidationError:
        return Response({'error': 'Ingrese un correo electrónico válido (ej: nombre@muni.cl).'},
                        status=status.HTTP_400_BAD_REQUEST)
    if email_registrado(email):
        return Response(
            {'error': 'Ya existe un usuario con este email'},
            status=status.HTTP_400_BAD_REQUEST
        )
    rut = re.sub(r'[^0-9]', '', str(request.data['rut'] or ''))
    rut_verificador = str(request.data.get('rut_verificador') or '').strip().upper()
    if not 7 <= len(rut) <= 8:
        return Response({'error': 'El RUT debe tener 7 u 8 dígitos antes del guion.'},
                        status=status.HTTP_400_BAD_REQUEST)
    if not rut_verificador or not _validate_rut_dv(rut, rut_verificador):
        return Response({'error': 'El RUT no es válido: revise el dígito verificador.'},
                        status=status.HTTP_400_BAD_REQUEST)
    rut_completo = normalizar_rut(rut, rut_verificador)
    if identificacion_registrada(rut_completo):
        return Response(
            {'error': 'Ya existe un usuario con este RUT'},
            status=status.HTTP_400_BAD_REQUEST
        )
    inspector_data = {
        'username': rut_completo,
        'email': email,
        'password': request.data['password'],
        'rut': rut,
        'rut_verificador': rut_verificador,
        'rut_completo': rut_completo,
        'primer_nombre': request.data['primer_nombre'],
        'primer_apellido': request.data['primer_apellido'],
        'is_inspector': True,
        'can_create_admins': crear_jefe,
        'created_by': request.user,
        'must_change_password': True,
    }
    try:
        with transaction.atomic():
            user = CustomUser.objects.create_user(**inspector_data)
            auditoria.registrar(RegistroCuentaPersonal.CREADA, user, actor=request.user)
        return Response({
            'message': 'Cuenta creada exitosamente.',
            'inspector': {
                'id': user.id,
                'email': user.email,
                'rut_completo': user.rut_completo,
                'primer_nombre': user.primer_nombre,
                'primer_apellido': user.primer_apellido,
                'can_create_admins': user.can_create_admins,
            }
        }, status=status.HTTP_201_CREATED)
    except Exception:
        # The details go to the log, never to the client
        logger.exception("No se pudo crear el inspector")
        return Response(
            {'error': 'No se pudo crear la cuenta. Revise los datos e intente nuevamente.'},
            status=status.HTTP_400_BAD_REQUEST
        )

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def list_inspectors(request):
    if not request.user.is_inspector or not request.user.can_create_admins:
        return Response(
            {'error': 'No tiene permisos para ver los revisores.'},
            status=status.HTTP_403_FORBIDDEN
        )
    inspectors = CustomUser.objects.filter(is_inspector=True)
    serializer = UserSerializer(inspectors, many=True)
    return Response(serializer.data)

def _nombre(user):
    if user is None:
        return None
    return ' '.join(p for p in (user.primer_nombre, user.primer_apellido) if p) or user.email


_rol = auditoria.rol


def _filtrar_cambios(cambios, params):
    """
    Filters a reviewer's state changes by the profile's search bar:
    ?folio= (part of it), ?postulante= (institución, name, RUT or email),
    ?concurso= (id), ?anio= and ?fecha_desde= / ?fecha_hasta= (YYYY-MM-DD, days
    of the change). Returns (queryset, error message or None).
    """
    from datetime import date
    from django.db.models import Q

    folio = (params.get('folio') or '').strip()
    if folio:
        cambios = cambios.filter(postulacion__codigo_folio__icontains=folio)
    postulante = (params.get('postulante') or '').strip()
    if postulante:
        from backend.rut import rut_compacto, sin_guion
        filtro = Q()
        for campo in ('nombre_institucion', 'rut_institucion', 'usuario__primer_nombre', 'usuario__primer_apellido',
                      'usuario__segundo_apellido', 'usuario__email', 'usuario__rut_completo'):
            filtro |= Q(**{f'postulacion__{campo}__icontains': postulante})
        # A RUT typed with dots or without its hyphen finds the institution or the account
        compacto = rut_compacto(postulante)
        if compacto:
            cambios = cambios.annotate(_rut_institucion=sin_guion('postulacion__rut_institucion'))
            filtro |= Q(_rut_institucion__icontains=compacto) | Q(postulacion__usuario__rut_completo__icontains=compacto)
        cambios = cambios.filter(filtro)
    concurso = params.get('concurso')
    if concurso:
        if not str(concurso).isdigit():
            return cambios, 'Concurso no válido.'
        cambios = cambios.filter(postulacion__concurso_id=concurso)
    anio = params.get('anio')
    if anio:
        if not str(anio).isdigit():
            return cambios, 'Año no válido.'
        cambios = cambios.filter(fecha__year=int(anio))
    for nombre, lookup in (('fecha_desde', 'fecha__date__gte'), ('fecha_hasta', 'fecha__date__lte')):
        valor = params.get(nombre)
        if valor:
            try:
                cambios = cambios.filter(**{lookup: date.fromisoformat(valor)})
            except ValueError:
                return cambios, 'Fecha no válida (use AAAA-MM-DD).'
    return cambios, None


def _tiempos_revisor(revisor):
    """
    The reviewer's review times (from "Iniciar revisión" to their decision), so
    they can see if they are getting faster: average, last, fastest, and the
    average of the last 5 against the earlier ones.
    """
    from backend.analytics import revisiones_medidas
    from backend.models import HistorialEstado

    decididas = HistorialEstado.objects.filter(usuario=revisor).values('postulacion')
    medidas = sorted((r for r in revisiones_medidas(decididas) if r['usuario_id'] == revisor.id),
                     key=lambda r: r['fin'])
    segundos = [round(r['segundos']) for r in medidas]
    promedio = lambda xs: round(sum(xs) / len(xs)) if xs else None  # noqa: E731
    ultimas, anteriores = segundos[-5:], segundos[:-5]
    return {
        'revisiones_medidas': len(segundos),
        'promedio_segundos': promedio(segundos),
        'ultima_segundos': segundos[-1] if segundos else None,
        'mejor_segundos': min(segundos) if segundos else None,
        'promedio_ultimas_5_segundos': promedio(ultimas) if anteriores else None,
        'promedio_anteriores_segundos': promedio(anteriores),
    }


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def inspector_perfil(request, inspector_id):
    """
    A reviewer's account, statistics, review times and state changes (paginated
    with ?page=, filtered like the postulaciones: see _filtrar_cambios), for the
    Inspector Jefe and the superadmin. Disabled accounts keep their history:
    accounts are never deleted.
    """
    from django.db.models import Count, Max
    from rest_framework.pagination import PageNumberPagination
    from backend import estados
    from backend.models import HistorialEstado

    if not (request.user.is_superuser or (request.user.is_inspector and request.user.can_create_admins)):
        return Response({'error': 'No tiene permisos para ver el perfil de los revisores.'},
                        status=status.HTTP_403_FORBIDDEN)
    revisor = get_object_or_404(CustomUser.objects.select_related('created_by'), pk=inspector_id, is_inspector=True)

    cambios = HistorialEstado.objects.filter(usuario=revisor)
    por_estado = dict(cambios.order_by().values_list('estado_nuevo').annotate(n=Count('id')))
    resumen = cambios.aggregate(postulaciones=Count('postulacion', distinct=True), ultimo=Max('fecha'))
    estadisticas = {
        'revisiones_iniciadas': por_estado.get(estados.EN_REVISION, 0),
        'admisibles': por_estado.get(estados.ADMISIBLE, 0),
        'no_admisibles': por_estado.get(estados.NO_ADMISIBLE, 0),
        'subsanaciones_solicitadas': por_estado.get(estados.REQUIERE_SUBSANACION, 0),
        'anuladas': por_estado.get(estados.ANULADA, 0),
        'postulaciones_atendidas': resumen['postulaciones'],
        'total_movimientos': sum(por_estado.values()),
        'ultimo_movimiento': resumen['ultimo'],
    }

    filtrados, error = _filtrar_cambios(cambios, request.query_params)
    if error:
        return Response({'error': error}, status=status.HTTP_400_BAD_REQUEST)
    # Options of the search bar: the concursos and years this reviewer worked on
    concursos = (cambios.order_by().values_list('postulacion__concurso_id', 'postulacion__concurso__nombre')
                 .distinct())
    anios = sorted({f.year for f in cambios.values_list('fecha', flat=True)}, reverse=True)

    paginador = PageNumberPagination()
    paginador.page_size = 20
    pagina = paginador.paginate_queryset(
        filtrados.select_related('postulacion__concurso').order_by('-fecha', '-id'), request)
    movimientos = [{
        'id': h.id,
        'fecha': h.fecha,
        'postulacion_id': h.postulacion_id,
        'folio': h.postulacion.codigo_folio,
        'concurso': h.postulacion.concurso.nombre,
        'estado_anterior': h.estado_anterior,
        'estado_anterior_label': estados.ETIQUETAS.get(h.estado_anterior, '') if h.estado_anterior else '',
        'estado_nuevo': h.estado_nuevo,
        'estado_nuevo_label': estados.ETIQUETAS.get(h.estado_nuevo, h.estado_nuevo),
        'motivo': h.motivo,
    } for h in pagina]

    return Response({
        'cuenta': {
            'id': revisor.id,
            'nombre': _nombre(revisor),
            'email': revisor.email,
            'rut_completo': revisor.rut_completo,
            'rol': _rol(revisor),
            'is_active': revisor.is_active,
            'fecha_creacion': revisor.date_joined,
            'ultimo_acceso': revisor.last_login,
            'creado_por': _nombre(revisor.created_by),
        },
        'estadisticas': estadisticas,
        'tiempos': _tiempos_revisor(revisor),
        'opciones_filtro': {
            'concursos': [{'id': cid, 'nombre': nombre} for cid, nombre in sorted(concursos, key=lambda c: c[1])],
            'anios': anios,
        },
        'movimientos': paginador.get_paginated_response(movimientos).data,
    })


# What a reviewer did with a postulación, as the cards of their profile filter it
DECISIONES_REVISOR = ('en_revision', 'admisible', 'no_admisible', 'requiere_subsanacion', 'anulada')


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def inspector_postulaciones(request, inspector_id):
    """
    The postulaciones a reviewer worked on, the most recent first (?page=). With
    ?decision=admisible (or en_revision, no_admisible, requiere_subsanacion,
    anulada) only those where this reviewer made that change. Each row has what
    the reviewer did last, how long their last review of it took and the
    postulación's current state. The search bar filters apply (_filtrar_cambios).
    """
    from django.db.models import Max
    from rest_framework.pagination import PageNumberPagination
    from backend import estados
    from backend.analytics import revisiones_medidas
    from backend.models import HistorialEstado, Postulacion

    if not (request.user.is_superuser or (request.user.is_inspector and request.user.can_create_admins)):
        return Response({'error': 'No tiene permisos para ver el perfil de los revisores.'},
                        status=status.HTTP_403_FORBIDDEN)
    revisor = get_object_or_404(CustomUser, pk=inspector_id, is_inspector=True)
    decision = request.query_params.get('decision') or ''
    if decision and decision not in DECISIONES_REVISOR:
        return Response({'error': 'Filtro no válido.'}, status=status.HTTP_400_BAD_REQUEST)

    cambios = HistorialEstado.objects.filter(usuario=revisor)
    if decision:
        cambios = cambios.filter(estado_nuevo=decision)
    cambios, error = _filtrar_cambios(cambios, request.query_params)
    if error:
        return Response({'error': error}, status=status.HTTP_400_BAD_REQUEST)
    por_postulacion = list(cambios.order_by().values('postulacion').annotate(ultima=Max('fecha')).order_by('-ultima'))

    paginador = PageNumberPagination()
    paginador.page_size = 20
    pagina = paginador.paginate_queryset(por_postulacion, request)
    ids = [fila['postulacion'] for fila in pagina]
    postulaciones = Postulacion.objects.select_related('usuario', 'concurso').in_bulk(ids)
    ultimo_cambio = {}
    for h in cambios.filter(postulacion_id__in=ids).order_by('fecha', 'id'):
        ultimo_cambio[h.postulacion_id] = h  # the last one wins
    tiempo = {}
    for r in revisiones_medidas(ids):
        if r['usuario_id'] == revisor.id:
            tiempo[r['postulacion_id']] = round(r['segundos'])  # their last review of it wins
    filas = []
    for pid in ids:
        p, h = postulaciones[pid], ultimo_cambio[pid]
        filas.append({
            'postulacion_id': p.id,
            'folio': p.codigo_folio,
            'postulante': p.nombre_institucion or _nombre(p.usuario),
            'concurso': p.concurso.nombre,
            'accion': h.estado_nuevo,
            'accion_label': estados.ETIQUETAS.get(h.estado_nuevo, h.estado_nuevo),
            'fecha_accion': h.fecha,
            'motivo': h.motivo,
            'tiempo_revision_segundos': tiempo.get(pid),
            'estado_actual': p.estado,
            'estado_actual_label': p.etiqueta_estado,  # tells apart "no admisible por plazo vencido"
        })
    return paginador.get_paginated_response(filas)


import logging
logger = logging.getLogger(__name__)

@api_view(['POST'])
@authentication_classes([])  # an old token in the browser must not block it
@permission_classes([AllowAny])
@throttle_classes([LoginRateThrottle])
def admin_login(request):
    email = request.data.get('email', '').strip()
    rut = request.data.get('rut', '').strip()
    password = request.data.get('password')

    # Locked after repeated failures with this account, even for the right password
    identificador = email or rut
    espera = bloqueo.segundos_bloqueado(identificador)
    if espera:
        return bloqueo.respuesta_bloqueo(espera)

    user = None
    if email:
        user = CustomUser.objects.filter(email__iexact=email).first()
    elif rut:
        user = CustomUser.objects.filter(rut_completo__iexact=rut).first()

    # Timing-safe: always perform a password check to prevent user enumeration
    if user is None or not user.is_inspector:
        # Dummy check so response time is constant whether user exists or not
        hashers_check_password(password or '', make_password('dummy-constant-salt'))
        bloqueo.registrar_fallo(identificador)
        return Response(
            {'error': 'Credenciales inválidas o la cuenta no es de un funcionario.'},
            status=status.HTTP_401_UNAUTHORIZED
        )

    if user.check_password(password):
        bloqueo.limpiar(identificador)
        # Only reveal that the account is disabled once the password is proven correct
        if not user.is_active:
            return Response(
                {'error': 'Esta cuenta ha sido deshabilitada. Contacte al Inspector Jefe.'},
                status=status.HTTP_403_FORBIDDEN
            )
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

    bloqueo.registrar_fallo(identificador)
    return Response(
        {'error': 'Credenciales inválidas o la cuenta no es de un funcionario.'},
        status=status.HTTP_401_UNAUTHORIZED
    )

@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def toggle_inspector_status(request, inspector_id):
    if not request.user.is_inspector or not request.user.can_create_admins:
        return Response(
            {'error': 'No tiene permisos para gestionar revisores.'},
            status=status.HTTP_403_FORBIDDEN
        )

    inspector_to_update = get_object_or_404(CustomUser, id=inspector_id, is_inspector=True)


    if inspector_to_update.is_superuser and not request.user.is_superuser:
        return Response({'error': 'No tiene permisos para modificar al superadministrador.'}, status=403)
    
    
    if inspector_to_update.id == request.user.id:
        return Response(
            {'error': 'No puede deshabilitar su propia cuenta'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # The Inspector Jefe manages the revisores; only the superadmin manages the Inspector Jefe
    if _es_jefe(inspector_to_update) and not request.user.is_superuser:
        return Response({'error': 'Solo el superadministrador puede habilitar o deshabilitar al Inspector Jefe.'},
                        status=status.HTTP_403_FORBIDDEN)
    if (_es_jefe(inspector_to_update) and not inspector_to_update.is_active
            and _jefes_activos().exclude(pk=inspector_to_update.pk).exists()):
        return Response({'error': 'Ya hay un Inspector Jefe activo. Deshabilítelo antes de activar a otro.'},
                        status=status.HTTP_400_BAD_REQUEST)

    previous_status = inspector_to_update.is_active
    inspector_to_update.is_active = not previous_status
    with transaction.atomic():
        inspector_to_update.save()
        if not inspector_to_update.is_active:
            _cerrar_todas_las_sesiones(inspector_to_update)
        auditoria.registrar(
            RegistroCuentaPersonal.ACTIVADA if inspector_to_update.is_active else RegistroCuentaPersonal.DESHABILITADA,
            inspector_to_update, actor=request.user)
    action = "activada" if inspector_to_update.is_active else "deshabilitada"
    return Response({
        'message': f'Cuenta {action} exitosamente',
        'is_active': inspector_to_update.is_active,
        'id': inspector_to_update.id
    }, status=status.HTTP_200_OK)



@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout(request):
    """Revokes the session's refresh token so it can't be used again."""
    try:
        RefreshToken(request.data.get('refresh', '')).blacklist()
    except TokenError:
        pass  # already expired or revoked: the session is closed either way
    return Response(status=status.HTTP_205_RESET_CONTENT)


@api_view(['POST'])
@authentication_classes([])  # an old token in the browser must not block it
@permission_classes([AllowAny])
@throttle_classes([PasswordResetRateThrottle])
def password_reset_request(request):
    """
    Emails a password recovery link. Always answers the same way, so the
    endpoint doesn't reveal which emails are registered.
    """
    email = (request.data.get('email') or '').strip()
    user = CustomUser.objects.filter(email__iexact=email, is_active=True).first() if email else None
    if user:
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        # Staff sign in at /admin: the page says so and links back there
        personal = '?personal=1' if (user.is_inspector or user.is_superuser) else ''
        link = f"{settings.FRONTEND_URL}/restablecer/{uid}/{token}{personal}"
        horas = settings.PASSWORD_RESET_TIMEOUT // 3600
        try:
            send_mail(
                'Recuperación de contraseña - Subvenciones Municipales',
                f"Hola,\n\nRecibimos una solicitud para restablecer la contraseña de su cuenta.\n"
                f"Para crear una nueva contraseña ingrese al siguiente enlace (válido por {horas} horas):\n\n{link}\n\n"
                f"Si usted no hizo esta solicitud, puede ignorar este correo.",
                None, [user.email],
            )
        except Exception:
            logger.exception("No se pudo enviar el correo de recuperación de contraseña")
    return Response({'detail': 'Si el correo está registrado, recibirá un enlace para restablecer su contraseña.'})


@api_view(['POST'])
@authentication_classes([])  # an old token in the browser must not block it
@permission_classes([AllowAny])
@throttle_classes([PasswordResetRateThrottle])
def password_reset_confirm(request):
    # Shown to applicants and staff alike: the page offers to ask for a new link
    invalid = Response({'error': 'El enlace no es válido o ya expiró.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        user = CustomUser.objects.get(pk=force_str(urlsafe_base64_decode(request.data.get('uid', ''))))
    except (CustomUser.DoesNotExist, ValueError, TypeError, OverflowError):
        return invalid
    if not user.is_active or not default_token_generator.check_token(user, request.data.get('token', '')):
        return invalid

    new_password = request.data.get('new_password') or ''
    if new_password != request.data.get('confirm_password'):
        return Response({'error': 'Las contraseñas no coinciden.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        validate_password(new_password, user)
    except DjangoValidationError as e:
        return Response({'error': e.messages[0]}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_password)
    user.must_change_password = False
    user.save()
    _cerrar_todas_las_sesiones(user)
    # Staff sign in at /admin, applicants at /: the page links to the right one
    return Response({'detail': 'Contraseña actualizada.',
                     'es_personal': bool(user.is_inspector or user.is_superuser)})
