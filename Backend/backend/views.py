import logging
from rest_framework import viewsets, status, filters, permissions
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from django.core.exceptions import ObjectDoesNotExist
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Q, Subquery
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404

# Models & Serializers
from .serializers import ConcursoSerializer, PostulacionSerializer, HistorialEstadoSerializer
from .models import Concurso, HistorialEstado, NotificacionCorreo, Postulacion
from .filtros import PostulacionFilter
from .rut import rut_compacto, sin_guion
from subvencion.subsanacion import FORM_PASOS, snapshot_campo
from subvencion import reglas
from . import estados
from .maquina_estados import cambiar_estado, ErrorDeDominio

User = get_user_model()
logger = logging.getLogger(__name__)


class BusquedaConRut(filters.SearchFilter):
    """
    The usual ?search=, but a term written like a RUT ("76.354.771-K",
    "76354771-k") is compared without dots or hyphen, so the institution is found
    however its RUT was typed (the queryset annotates _rut_compacto).
    """
    def get_search_terms(self, request):
        return [rut_compacto(t) or t for t in super().get_search_terms(request)]

class ConcursoViewSet(viewsets.ModelViewSet):
    queryset = Concurso.objects.all()
    serializer_class = ConcursoSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['estado']
    search_fields = ['nombre', 'descripcion']
    ordering_fields = ['fecha_creacion', 'fecha_apertura', 'fecha_cierre']
    
    def get_permissions(self):
        """Restrict write actions to admin/inspector users."""
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            class IsAdminOrInspector(permissions.BasePermission):
                def has_permission(self, request, view):
                    u = request.user
                    return u and u.is_authenticated and (u.is_superuser or getattr(u, 'is_inspector', False) or getattr(u, 'can_create_admins', False))
            return [IsAuthenticated(), IsAdminOrInspector()]
        return [IsAuthenticated()]

    def check_object_permissions(self, request, obj):
        """Additional check: only superusers, inspectors, or jefes can modify concursos."""
        super().check_object_permissions(request, obj)
        if self.action in ['update', 'partial_update', 'destroy']:
            user = request.user
            if not (user.is_superuser or user.is_inspector or user.can_create_admins):
                raise permissions.PermissionDenied('No tiene permisos para modificar concursos.')

    def update(self, request, *args, **kwargs):
        # Also covers partial_update. Judged by the stored state, so a request
        # can't reopen a closed concurso and edit it at the same time.
        concurso = self.get_object()
        if concurso.estado in Concurso.ESTADOS_CERRADOS:
            mensaje = f'El concurso está {concurso.get_estado_display().lower()} y ya no se puede editar.'
            return Response({'error': mensaje, 'message': mensaje}, status=status.HTTP_409_CONFLICT)
        # Going back to borrador would hide the concurso from those who already applied
        if (concurso.estado != 'borrador' and request.data.get('estado') == 'borrador'
                and concurso.postulaciones.exists()):
            mensaje = 'El concurso ya tiene postulaciones y no puede volver a borrador.'
            return Response({'error': mensaje, 'message': mensaje}, status=status.HTTP_409_CONFLICT)
        if concurso.postulaciones.exists():
            mensaje = self._cambio_no_permitido(concurso, request, kwargs.get('partial', False))
            if mensaje:
                return Response({'error': mensaje, 'message': mensaje}, status=status.HTTP_409_CONFLICT)
        return super().update(request, *args, **kwargs)

    # What can't change once someone applied: the applicants already read it
    CAMPOS_FIJOS_CON_POSTULACIONES = {
        'nombre': 'el nombre', 'descripcion': 'la descripción', 'fondo': 'el fondo', 'tipo': 'el tipo',
        'fecha_apertura': 'la fecha de apertura',
    }

    def _cambio_no_permitido(self, concurso, request, parcial):
        """
        With postulaciones (even drafts) only the estado can change and the
        closing date can only move later. Sending the current value is fine.
        Returns the error message, or None.
        """
        serializer = self.get_serializer(concurso, data=request.data, partial=parcial)
        serializer.is_valid(raise_exception=True)
        datos = serializer.validated_data
        cambiados = []
        for campo, etiqueta in self.CAMPOS_FIJOS_CON_POSTULACIONES.items():
            if campo not in datos:
                continue
            nuevo, actual = datos[campo], getattr(concurso, campo)
            if campo == 'fecha_apertura':
                # The form edits days: the same day at another hour is not a change
                nuevo, actual = timezone.localdate(nuevo), timezone.localdate(actual)
            if nuevo != actual:
                cambiados.append(etiqueta)
        if cambiados:
            return (f'El concurso ya tiene postulaciones: no se puede cambiar {", ".join(cambiados)}. '
                    'Solo se puede cambiar el estado o extender la fecha de cierre.')
        if 'fecha_cierre' in datos and datos['fecha_cierre'] < concurso.fecha_cierre:
            return 'El concurso ya tiene postulaciones: la fecha de cierre solo se puede extender, no adelantar.'
        return None

    def destroy(self, request, *args, **kwargs):
        # Only the Inspector-Jefe can delete, and never a concurso with postulaciones
        # (deleting it would cascade to every postulación and form).
        if not (request.user.is_superuser or request.user.can_create_admins):
            return Response({'error': 'Solo el Inspector Jefe puede eliminar concursos.'}, status=403)
        concurso = self.get_object()
        if concurso.postulaciones.exists():
            return Response(
                {'error': 'No se puede eliminar un concurso que ya tiene postulaciones. Puede finalizarlo o cancelarlo.'},
                status=400,
            )
        return super().destroy(request, *args, **kwargs)

    def get_queryset(self):
        user = self.request.user
        base = Concurso.objects.select_related('archivado_por').annotate(
            _total_postulaciones=Count('postulaciones', distinct=True),
            _pendientes=Count('postulaciones', distinct=True, filter=Q(
                postulaciones__estado__in=estados.EN_EVALUACION | {estados.REQUIERE_SUBSANACION})),
        ).order_by('-fecha_creacion')
        if user.is_superuser or user.can_create_admins or getattr(user, 'is_inspector', False):
            # ?archivado=true / false: the Archivo or the main list (both without the parameter)
            archivado = self.request.query_params.get('archivado')
            if archivado in ('true', 'false'):
                base = base.filter(archivado=archivado == 'true')
            return base.all()
        if self.action == 'list':
            # Applicants browse only the concursos receiving postulaciones now: active
            # and inside their dates (Concurso.recibe_postulaciones). A concurso still
            # "activo" after its closing day no longer appears.
            ahora = timezone.now()
            return base.filter(estado='activo', fecha_apertura__lte=ahora, fecha_cierre__gte=ahora)
        # Detail: also the concursos the applicant already applied to, whatever their
        # state now (finalizado, cancelado...), so they can still read what they submitted
        return base.filter(Q(estado='activo') | Q(id__in=Postulacion.objects.filter(usuario=user).values('concurso_id')))

    # --- ARCHIVE (Inspector Jefe / superadmin) ---
    def _puede_archivar(self, user):
        return user.is_superuser or getattr(user, 'can_create_admins', False)

    @action(detail=True, methods=['post'])
    def archivar(self, request, pk=None):
        """Moves a finished concurso, with its postulaciones, to the Archivo."""
        if not self._puede_archivar(request.user):
            return Response({'error': 'Solo el Inspector Jefe puede archivar concursos.'}, status=403)
        with transaction.atomic():
            concurso = Concurso.objects.select_for_update().get(pk=self.get_object().pk)
            error = concurso.error_archivar()
            if error:
                return Response({'error': error, 'message': error}, status=status.HTTP_409_CONFLICT)
            concurso.archivado = True
            concurso.fecha_archivado = timezone.now()
            concurso.archivado_por = request.user
            concurso.save(update_fields=['archivado', 'fecha_archivado', 'archivado_por', 'fecha_actualizacion'])
        logger.info(f'Concurso {concurso.id} archivado por {request.user.email}')
        return Response(self.get_serializer(self.get_queryset().get(pk=concurso.pk)).data)

    @action(detail=True, methods=['post'])
    def desarchivar(self, request, pk=None):
        """Brings an archived concurso back to the main lists (e.g. archived by mistake)."""
        if not self._puede_archivar(request.user):
            return Response({'error': 'Solo el Inspector Jefe puede desarchivar concursos.'}, status=403)
        concurso = self.get_object()
        if not concurso.archivado:
            return Response({'error': 'El concurso no está archivado.'}, status=status.HTTP_409_CONFLICT)
        Concurso.objects.filter(pk=concurso.pk).update(archivado=False, fecha_archivado=None, archivado_por=None,
                                                        fecha_actualizacion=timezone.now())
        logger.info(f'Concurso {concurso.id} desarchivado por {request.user.email}')
        return Response(self.get_serializer(self.get_queryset().get(pk=concurso.pk)).data)


class PostulacionViewSet(viewsets.ReadOnlyModelViewSet):
    # Read-only: postulaciones are created and changed only through the actions
    # below (submit, evaluate, request corrections), never by raw create/update/delete.
    serializer_class = PostulacionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, BusquedaConRut]
    filterset_class = PostulacionFilter  # estado, concurso, fecha_desde / fecha_hasta...
    # ?search= uses the columns promoted from the forms' JSON, never the JSON itself
    search_fields = ['codigo_folio', 'nombre_institucion', '_rut_compacto', 'titulo_proyecto', 'usuario__email']

    def get_queryset(self):
        user = self.request.user
        # The latest email to the applicant's account address (PostulacionSerializer.correo_postulante)
        ultimo_correo = NotificacionCorreo.objects.filter(postulacion=OuterRef('pk'), es_cuenta=True).order_by('-id')
        qs = Postulacion.objects.select_related('usuario', 'concurso', 'form2a', 'form2b', 'archivado_por').annotate(
            _rut_compacto=sin_guion('rut_institucion'),
            _correo_estado_envio=Subquery(ultimo_correo.values('estado_envio')[:1]),
            _correo_enviado_en=Subquery(ultimo_correo.values('enviado_en')[:1]),
            _correo_para_estado=Subquery(ultimo_correo.values('historial__estado_nuevo')[:1]),
            _vencida_por_plazo=Exists(HistorialEstado.objects.filter(
                postulacion=OuterRef('pk'), estado_nuevo=estados.NO_ADMISIBLE,
                origen=estados.ORIGEN_SISTEMA_VENCIMIENTO)),
            # Who started the current review (the last change to 'en revisión')
            _revisor_en_curso_id=Subquery(HistorialEstado.objects.filter(
                postulacion=OuterRef('pk'), estado_nuevo=estados.EN_REVISION,
            ).order_by('-fecha', '-id').values('usuario_id')[:1]),
            # ...and when (the review clock runs from there)
            _revision_iniciada_en=Subquery(HistorialEstado.objects.filter(
                postulacion=OuterRef('pk'), estado_nuevo=estados.EN_REVISION,
            ).order_by('-fecha', '-id').values('fecha')[:1]),
        )

        if user.is_superuser or user.can_create_admins or user.is_inspector:
            # The reviewer's list shows submitted postulaciones, most recently submitted
            # first. A DB constraint guarantees only those have fecha_envio (never a
            # draft), so this filter and order use the postulacion_fecha_envio index.
            # Detail actions still see drafts, so evaluating one reports a clear error.
            if self.action == 'list':
                return qs.filter(fecha_envio__isnull=False).order_by('-fecha_envio', '-id')
            return qs

        # Regular users only see their own
        return qs.filter(usuario=user)

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        user = request.user
        if (user.is_superuser or user.can_create_admins or user.is_inspector) and isinstance(response.data, dict):
            # Per-estado totals with the same filters (concurso, dates, search) except
            # the estado itself, for the panel's cards: they count every page.
            params = request.query_params.copy()
            params.pop('estado', None)
            base = PostulacionFilter(params, queryset=self.get_queryset(), request=request).qs
            base = BusquedaConRut().filter_queryset(request, base, self)
            response.data['conteo_estados'] = dict(base.order_by().values_list('estado').annotate(total=Count('id')))
            if params.get('archivada') == 'true':
                # Years of the Historial (the year of the concurso), for its year selector
                params.pop('anio', None)
                anios = PostulacionFilter(params, queryset=self.get_queryset(), request=request).qs
                response.data['anios'] = sorted(
                    {a for a in anios.order_by().values_list('concurso__fecha_apertura__year', flat=True) if a},
                    reverse=True)
        return response

    # --- ACTIONS: ARCHIVE A POSTULACIÓN (Inspector Jefe / superadmin) ---
    def _puede_archivar(self, user):
        return user.is_superuser or getattr(user, 'can_create_admins', False)

    @action(detail=True, methods=['post'])
    def archivar(self, request, pk=None):
        """Moves a postulación with its final result to the Historial."""
        if not self._puede_archivar(request.user):
            return Response({'error': 'Solo el Inspector Jefe puede archivar postulaciones.'}, status=403)
        with transaction.atomic():
            p = Postulacion.objects.select_for_update().select_related('concurso').get(pk=self.get_object().pk)
            error = p.error_archivar()
            if error:
                return Response({'error': error}, status=status.HTTP_409_CONFLICT)
            p.archivada = True
            p.fecha_archivado = timezone.now()
            p.archivado_por = request.user
            p.save(update_fields=['archivada', 'fecha_archivado', 'archivado_por', 'fecha_actualizacion'])
        logger.info(f'Postulacion {p.id} archivada por {request.user.email}')
        return Response(self.get_serializer(p).data)

    @action(detail=True, methods=['post'])
    def desarchivar(self, request, pk=None):
        """Brings an archived postulación back to the current ones (archived by mistake)."""
        if not self._puede_archivar(request.user):
            return Response({'error': 'Solo el Inspector Jefe puede desarchivar postulaciones.'}, status=403)
        p = self.get_object()
        if p.concurso.archivado:
            return Response({'error': 'Se archivó junto con su concurso: desarchive el concurso.'},
                            status=status.HTTP_409_CONFLICT)
        if not p.archivada:
            return Response({'error': 'La postulación no está archivada.'}, status=status.HTTP_409_CONFLICT)
        Postulacion.objects.filter(pk=p.pk).update(archivada=False, fecha_archivado=None, archivado_por=None,
                                                    fecha_actualizacion=timezone.now())
        p.refresh_from_db()
        return Response(self.get_serializer(p).data)

    # --- ACTION: START (the applicant picks a concurso) ---
    @action(detail=False, methods=['post'])
    def iniciar(self, request):
        """Returns the applicant's postulación for the concurso, creating it in borrador."""
        concurso = get_object_or_404(Concurso, id=request.data.get('concurso_id'))
        existente = Postulacion.objects.filter(usuario=request.user, concurso=concurso).first()
        if existente is None and not concurso.recibe_postulaciones:
            return Response({'error': 'El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo).'},
                            status=status.HTTP_400_BAD_REQUEST)
        postulacion, creada = existente, False
        if postulacion is None:
            postulacion, creada = Postulacion.iniciar(request.user, concurso)
        data = self.get_serializer(postulacion).data
        return Response(data, status=status.HTTP_201_CREATED if creada else status.HTTP_200_OK)

    # --- ACTION: CHECK READINESS ---
    @action(detail=False, methods=['get'])
    def check_readiness(self, request):
        concurso_id = request.query_params.get('concurso')
        if not concurso_id:
            return Response({'error': 'Debe indicar el concurso.'}, status=400)
        concurso = get_object_or_404(Concurso, id=concurso_id)
        postulacion = Postulacion.objects.filter(usuario=request.user, concurso=concurso).first()
        return Response(_readiness(postulacion, concurso))

    # --- ACTION: SUBMIT (borrador / requiere_subsanación -> enviada) ---
    @action(detail=False, methods=['post'])
    def submit_postulacion(self, request):
        """
        Submits the applicant's postulación (it was created in borrador when the
        concurso was picked), or re-submits it after a subsanación.
        """
        concurso_id = request.data.get('concurso_id')
        if not concurso_id:
            return Response({'error': 'Debe indicar el concurso.'}, status=400)
        concurso = get_object_or_404(Concurso, id=concurso_id)

        with transaction.atomic():
            # Envíos to the same concurso go one at a time: two accounts of the same
            # organization sending at the same moment can't both pass the one-per-
            # organization check (_error_envio). The concurso is locked before the
            # postulación, always in that order.
            Concurso.objects.select_for_update().filter(pk=concurso.pk).first()
            postulacion = (
                Postulacion.objects.select_for_update()
                .filter(usuario=request.user, concurso=concurso).first()
            )
            readiness = _readiness(postulacion, concurso)
            if not readiness['can_postulate']:
                return Response({'error': readiness['error']}, status=status.HTTP_400_BAD_REQUEST)

            es_reenvio = postulacion.estado == estados.REQUIERE_SUBSANACION
            try:
                postulacion = cambiar_estado(postulacion, estados.ENVIADA, request.user, origen=estados.ORIGEN_ENVIO)
            except ErrorDeDominio as e:
                return Response({'error': str(e)}, status=e.http_status)
            # The forms lock themselves: they are only editable while the postulación is.

            # The state is "enviada" again: the review starts over when a reviewer presses "Iniciar revisión"
            message = (
                'Correcciones enviadas exitosamente. Su postulación quedó enviada y será revisada nuevamente.'
                if es_reenvio else 'Postulación enviada exitosamente.'
            )
            return Response({
                'message': message,
                'postulacion_id': postulacion.id,
                'codigo_folio': postulacion.codigo_folio,
                # Where the comprobante goes (the registered account email); it's queued with the envío
                'correo_comprobante': request.user.email,
            }, status=status.HTTP_200_OK)

    # --- ACTION: REOPEN A COMPLETED FORM (applicant, before sending) ---
    @action(detail=True, methods=['post'], url_path='reabrir-formulario')
    def reabrir_formulario(self, request, pk=None):
        """
        Unmarks a completed form so the applicant can fix it before sending
        (or before re-sending a subsanación). It must be completed again to send.
        """
        postulacion = self.get_object()
        if postulacion.usuario_id != request.user.id:
            return Response({'error': 'Solo el postulante puede editar sus formularios.'}, status=403)
        form_key = request.data.get('form')
        if form_key not in Postulacion.FORM_KEYS:
            return Response({'error': 'Formulario no válido.'}, status=400)
        with transaction.atomic():
            p = Postulacion.objects.select_for_update().select_related('concurso').get(pk=postulacion.pk)
            error = p.error_reapertura(form_key)
            if error:
                return Response({'error': error}, status=409)
            p.marcar_formulario(form_key, False)
            p.save(update_fields=[f'{form_key}_completado', 'fecha_actualizacion'])
        return Response({'message': 'El formulario quedó abierto para editar. Vuelva a completarlo para enviar.',
                         'form': form_key})

    # --- ACTION: ADMIN EVALUATE (start review / declare admisible / declare no admisible) ---
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='evaluate')
    def evaluar_postulacion(self, request, pk=None):
        # Permission check: only inspectors can evaluate
        if not (request.user.is_superuser or getattr(request.user, 'is_inspector', False)):
            return Response({'error': 'No tiene permisos para evaluar postulaciones'}, status=403)
        postulacion = self.get_object()
        accion = request.data.get('accion')
        comentarios = (request.data.get('comentarios') or '').strip()

        # Correction requests have their own endpoint (solicitar-correccion)
        acciones_validas = (estados.INICIAR_REVISION, estados.DECLARAR_ADMISIBLE, estados.DECLARAR_NO_ADMISIBLE)
        if accion not in acciones_validas:
            return Response({'error': 'Acción no válida'}, status=400)

        if accion == estados.DECLARAR_NO_ADMISIBLE and not comentarios:
            return Response({'error': 'Debe indicar el motivo de la no admisibilidad.'}, status=400)

        try:
            postulacion = cambiar_estado(postulacion, estados.destino(accion), request.user, motivo=comentarios)
        except ErrorDeDominio as e:
            return Response({'error': str(e)}, status=e.http_status)
        return Response({'message': f'Postulación actualizada a: {postulacion.estado}'})

    # --- ACTION: ADMIN REQUEST CORRECTION (Granular) ---
    @action(detail=True, methods=['post'], url_path='solicitar-correccion')
    def solicitar_correccion(self, request, pk=None):
        # Permission check: only inspectors can request corrections
        if not (request.user.is_superuser or getattr(request.user, 'is_inspector', False)):
            return Response({'error': 'No tiene permisos para evaluar postulaciones'}, status=403)
        postulacion = self.get_object()

        comentarios = request.data.get('comentarios', '')
        forms = {key: postulacion.formulario(key) for key in Postulacion.FORM_KEYS}

        try:
            observaciones = _parse_observaciones_campos(request.data.get('observaciones'), forms)
        except ValueError as e:
            return Response({'error': str(e)}, status=400)

        # Only a form with fields flagged as incorrect is unlocked, and the applicant
        # can change only those fields: a form can't be unlocked without them.
        if not observaciones:
            return Response({'error': 'Para pedir una subsanación debe marcar al menos un campo como incorrecto.'},
                            status=400)
        for key, nombre in (('form2a', 'F-2.A'), ('form2b', 'F-2.B')):
            if request.data.get(f'unlock_{key}') in (True, 'true', 'True', '1', 1) and key not in observaciones:
                return Response({'error': f'El {nombre} no tiene campos marcados como incorrectos: no se puede desbloquear.'},
                                status=400)
        desbloquear = [key for key, form in forms.items() if key in observaciones and form is not None]

        try:
            cambiar_estado(
                postulacion, estados.REQUIERE_SUBSANACION, request.user, motivo=comentarios,
                observaciones=observaciones, desbloquear=desbloquear,
            )
        except ErrorDeDominio as e:
            return Response({'error': str(e)}, status=e.http_status)
        return Response({'status': 'ok'})

    # --- ACTION: ANNUL (Inspector-Jefe only, reason required) ---
    @action(detail=True, methods=['post'])
    def anular(self, request, pk=None):
        """
        Final state for a postulación that must not continue (borrador or enviada,
        see estados.ANULABLES). The state machine checks the role and the reason.
        """
        postulacion = self.get_object()
        try:
            postulacion = cambiar_estado(postulacion, estados.ANULADA, request.user,
                                         motivo=request.data.get('motivo'))
        except ErrorDeDominio as e:
            return Response({'error': str(e)}, status=e.http_status)
        return Response({'message': 'Postulación anulada.', 'estado': postulacion.estado})

    # --- ACTION: STATE HISTORY (read-only) ---
    @action(detail=True, methods=['get'])
    def historial(self, request, pk=None):
        """Reviewers see any postulación's history; applicants only their own (get_object filters)."""
        postulacion = self.get_object()
        filas = postulacion.historial.select_related('usuario')
        serializer = HistorialEstadoSerializer(filas, many=True, context={'request': request})
        return Response(serializer.data)


def _error_envio(postulacion, concurso):
    """Business rules for submitting (or re-submitting) a postulación. Returns an error message or None."""
    if postulacion is None:
        return 'Faltan los formularios: el F-2.A y el F-2.B deben estar completos antes de postular.'
    if not estados.puede_pasar(postulacion.estado, estados.ENVIADA, estados.ORIGEN_ENVIO):
        etiqueta = estados.ETIQUETAS.get(postulacion.estado, postulacion.estado)
        return f'Ya existe una postulación con estado: {etiqueta}. No se puede reenviar.'

    if postulacion.estado == estados.REQUIERE_SUBSANACION:
        if postulacion.subsanacion_expirada:
            return f'El plazo de {Postulacion.DIAS_LIMITE_SUBSANACION} días para subsanar la postulación ya venció.'
    elif not concurso.recibe_postulaciones:
        return 'El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo).'

    form2a, form2b = postulacion.formulario('form2a'), postulacion.formulario('form2b')
    if form2a is None or form2b is None:
        return 'Faltan los formularios: el F-2.A y el F-2.B deben estar completos antes de postular.'
    for nombre, form_key in (('F-2.A', 'form2a'), ('F-2.B', 'form2b')):
        if not postulacion.formulario_completado(form_key):
            return f'Falta enviar el formulario {nombre} antes de enviar la postulación.'
    error_montos = reglas.error_coincidencia_montos(form2a.paso4_data, form2b.paso7_data)
    if error_montos:
        return error_montos
    # One postulación per organization and concurso: another account of the same
    # organization (same institution RUT) can't send a second one. A re-envío after a
    # subsanación is checked only if the reviewer flagged that RUT: otherwise it can't
    # have changed, and postulaciones sent before this rule must still be correctable.
    rut_observado = 'rut' in (((postulacion.observaciones_campos or {}).get('form2a') or {}).get('paso1') or {})
    if postulacion.estado == estados.BORRADOR or rut_observado:
        if Postulacion.enviada_de_la_organizacion(concurso.id, postulacion.rut_institucion, excluir=postulacion.pk):
            return Postulacion.mensaje_organizacion_repetida(postulacion.rut_institucion)
    return None


def _readiness(postulacion, concurso):
    """What the applicant still needs before submitting; shared by check_readiness and submit."""
    error = _error_envio(postulacion, concurso)
    return {
        'postulacion_id': postulacion.id if postulacion else None,
        'form2a_ready': bool(postulacion and postulacion.formulario('form2a')),
        'form2b_ready': bool(postulacion and postulacion.formulario('form2b')),
        'form2a_completado': bool(postulacion and postulacion.form2a_completado),
        'form2b_completado': bool(postulacion and postulacion.form2b_completado),
        'already_postulated': bool(postulacion) and postulacion.estado not in estados.EDITABLES,
        'can_postulate': error is None,
        'error': error,
        'concurso_abierto': concurso.recibe_postulaciones,
    }


def _parse_observaciones_campos(raw, forms):
    """
    Validates the reviewer's flagged fields and stores a snapshot of each value.
    Input:  { "form2a": { "paso2": { "rut": "motivo" } } }
    Output: { "form2a": { "paso2": { "rut": { "motivo": "...", "valor_anterior": {...} } } } }
    """
    if not raw:
        return {}
    if not isinstance(raw, dict):
        raise ValueError('Formato de observaciones inválido.')

    result = {}
    for form_key, pasos in raw.items():
        if form_key not in FORM_PASOS or not isinstance(pasos, dict):
            raise ValueError('Formato de observaciones inválido.')
        form = forms.get(form_key)
        if form is None:
            raise ValueError(f'No existe el formulario {form_key} para esta postulación.')

        for paso, campos in pasos.items():
            if paso not in FORM_PASOS[form_key] or not isinstance(campos, dict):
                raise ValueError('Formato de observaciones inválido.')
            paso_data = getattr(form, f'{paso}_data') or {}

            for field, motivo in campos.items():
                if field not in paso_data:
                    raise ValueError(f'El campo "{field}" no existe en {paso}.')
                motivo = motivo or ''
                if not isinstance(motivo, str) or len(motivo) > 500:
                    raise ValueError('El motivo debe ser un texto de máximo 500 caracteres.')
                result.setdefault(form_key, {}).setdefault(paso, {})[field] = {
                    'motivo': motivo.strip(),
                    'valor_anterior': snapshot_campo(paso_data, field),
                }
    return result


# --- OTHER VIEWS ---

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def concursos_disponibles(request):
    user = request.user
    now = timezone.now()
    concursos_activos = Concurso.objects.filter(estado='activo', fecha_apertura__lte=now, fecha_cierre__gte=now)
    # A postulación still being edited (borrador / requiere_subsanación) keeps its concurso available
    concursos_aplicados = Postulacion.objects.filter(
        usuario=user
    ).exclude(estado__in=estados.EDITABLES).values_list('concurso_id', flat=True)
    concursos_disponibles = concursos_activos.exclude(
        id__in=concursos_aplicados
    )
    
    serializer = ConcursoSerializer(concursos_disponibles, many=True)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def admin_stats(request):
    user = request.user
    if not (user.is_superuser or user.is_inspector or user.can_create_admins):
        return Response({'error': 'No autorizado'}, status=403)
    
    from django.db.models import Q
    # Drafts aren't submitted yet, so the reviewer's panel doesn't count them
    postulacion_stats = Postulacion.objects.exclude(estado=estados.BORRADOR).aggregate(
        total=Count('id'),
        pendientes=Count('id', filter=Q(estado=estados.ENVIADA)),
    )
    stats = {
        'totalConcursos': Concurso.objects.count(),
        'totalPostulaciones': postulacion_stats['total'],
        'postulacionesPendientes': postulacion_stats['pendientes'],
        'totalUsuarios': User.objects.count()
    }
    return Response(stats)