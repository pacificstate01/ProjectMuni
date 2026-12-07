import os
import re
import secrets
import typing
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.db import transaction
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied, ValidationError
from .models import Form2ASubmission, Form2BSubmission
from .serializers import Form2ASubmissionSerializer, Form2BSubmissionSerializer
from backend import estados
from . import subsanacion, archivos

# --- Upload rules ---
# Field names become part of the storage path, so only plain identifiers are
# accepted (no "/", "..", etc.). Only PDF and images are allowed, and the content
# must match the extension: renaming an Excel to .pdf doesn't get it through.
UPLOAD_FIELD_RE = re.compile(r'^[A-Za-z0-9_]{1,100}$')
UPLOAD_FIRMAS = {  # extension -> first bytes of the file
    '.pdf': b'%PDF-',
    '.jpg': b'\xff\xd8\xff',
    '.jpeg': b'\xff\xd8\xff',
    '.png': b'\x89PNG\r\n\x1a\n',
}
UPLOAD_MAX_BYTES = 10 * 1024 * 1024  # 10 MB per file
UPLOAD_MAX_FILES = 60                # per request


def es_revisor(user):
    """Municipal staff: they can read every form but never edit an applicant's data."""
    return user.is_superuser or getattr(user, 'is_inspector', False) or getattr(user, 'can_create_admins', False)


def validar_archivos(files):
    if len(files) > UPLOAD_MAX_FILES:
        raise ValidationError({'detail': f'No se pueden subir más de {UPLOAD_MAX_FILES} archivos a la vez.'})
    for field_name, file_obj in files.items():
        if not UPLOAD_FIELD_RE.match(field_name):
            raise ValidationError({'detail': 'Nombre de archivo inválido.'})
        ext = os.path.splitext(file_obj.name)[1].lower()
        if ext not in UPLOAD_FIRMAS:
            raise ValidationError({
                'detail': f'El archivo "{file_obj.name}" tiene un formato no permitido. '
                          'Formatos válidos: PDF, JPG, PNG.'
            })
        if file_obj.size > UPLOAD_MAX_BYTES:
            raise ValidationError({'detail': f'El archivo "{file_obj.name}" supera el máximo de 10 MB.'})
        inicio = file_obj.read(1024)
        file_obj.seek(0)
        # A PDF may carry a few bytes before its header
        valido = UPLOAD_FIRMAS[ext] in inicio if ext == '.pdf' else inicio.startswith(UPLOAD_FIRMAS[ext])
        if not valido:
            raise ValidationError({
                'detail': f'El contenido del archivo "{file_obj.name}" no corresponde a un {ext[1:].upper()} válido.'
            })


def guardar_archivo(instance, folder, field_name, file_obj):
    """
    Stores an already-validated upload under a new, unique name and returns its
    storage path. Nothing is overwritten or deleted here: the file it replaces
    is removed only after the database commits the new path (see _save).
    """
    ext = os.path.splitext(file_obj.name)[1].lower()
    postulacion = instance.postulacion
    # Same folder layout as before the forms were linked to the postulación, so existing files keep working
    file_path = (f"uploads/concurso_{postulacion.concurso_id}/{folder}_user_{postulacion.usuario_id}/"
                 f"{field_name}_{instance.id}_{secrets.token_hex(6)}{ext}")
    # Store the private storage path; readers get a signed URL (see archivos.py)
    return default_storage.save(file_path, ContentFile(file_obj.read()))


class BaseFormViewSet(viewsets.ModelViewSet):
    """
    Shared rules for Form 2A / 2B (each belongs 1:1 to a postulación):
    - Applicants read and write only their own forms, and only while the postulación
      is in borrador / requiere_subsanación and the form wasn't marked complete.
    - Reviewers read every form but can't create, edit or delete them.
    """
    permission_classes = [IsAuthenticated]
    form_model: typing.Any = None
    form_key = ''

    def get_queryset(self):
        user = self.request.user
        queryset = self.form_model.objects.select_related('postulacion__usuario', 'postulacion__concurso')
        if not es_revisor(user):
            queryset = queryset.filter(postulacion__usuario=user)

        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(postulacion__concurso_id=concurso_id)

        return queryset.order_by('-id')

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            # A reviewer reads the forms only after pressing "Iniciar revisión" (the
            # review clock starts there). The Inspector Jefe and the superadmin can always.
            if (obj.postulacion.usuario_id != request.user.id and obj.postulacion.estado == estados.ENVIADA
                    and not (request.user.is_superuser or getattr(request.user, 'can_create_admins', False))):
                raise PermissionDenied('Inicia la revisión para ver los formularios de esta postulación.')
            return
        if obj.postulacion.usuario_id != request.user.id:
            raise PermissionDenied('No tiene permisos para modificar este formulario.')
        if not obj.postulacion.formulario_editable(self.form_key):
            raise PermissionDenied('Este formulario ya ha sido enviado y no puede ser modificado.')

    def create(self, request, *args, **kwargs):
        if es_revisor(request.user):
            raise PermissionDenied('Los revisores no pueden crear ni modificar formularios de postulantes.')
        return super().create(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        raise PermissionDenied('Los formularios no se pueden eliminar.')

    def _handle_files(self, request, instance, subir):
        """Stores request.FILES through `subir(field_name, file_obj, ruta_anterior)` and saves the new paths."""
        raise NotImplementedError

    def _save(self, serializer, **kwargs):
        """
        Saves the form and its uploads so storage and database can't disagree:
        - the DB work runs in one transaction; new files get unique names;
        - if anything fails (upload, DB write or commit), the files uploaded by
          this request are deleted again: no object without a path;
        - the files they replace are deleted only after the commit, so the DB
          never points to an object that is gone: no path without an object.
        """
        validar_archivos(self.request.FILES)
        subidos, reemplazados = [], []

        def subir(field_name, file_obj, ruta_anterior):
            ruta = guardar_archivo(instance, self.form_key, field_name, file_obj)
            subidos.append(ruta)
            if ruta_anterior and isinstance(ruta_anterior, str):
                reemplazados.extend(archivos.rutas_en(ruta_anterior))
            return ruta

        try:
            with transaction.atomic():
                instance = serializer.save(**kwargs)
                if self.request.FILES:
                    self._handle_files(self.request, instance, subir)
                    # Keep a replaced file if the form, a subsanación snapshot or a
                    # comprobante de envío (what was sent before) still points to it
                    en_uso = archivos.rutas_en(
                        *(getattr(instance, f.name) for f in instance._meta.fields if f.name.endswith('_data')),
                        instance.postulacion.observaciones_campos,
                        *instance.postulacion.comprobantes.values_list('datos', flat=True),
                    )
                    sobrantes = [r for r in reemplazados if r not in en_uso and r not in subidos]
                    transaction.on_commit(lambda: archivos.borrar(sobrantes))
        except BaseException:
            archivos.borrar(subidos)
            raise

    def perform_create(self, serializer):
        self._save(serializer)

    def perform_update(self, serializer):
        self._save(serializer)


class Form2AViewSet(BaseFormViewSet):
    serializer_class = Form2ASubmissionSerializer
    form_model = Form2ASubmission
    form_key = 'form2a'

    def _handle_files(self, request, instance, subir):
        updated_paso2 = instance.paso2_data.copy() if instance.paso2_data else {}
        updated_paso6 = instance.paso6_data.copy() if instance.paso6_data else {}
        campos_bloqueo = subsanacion.get_campos_observados(instance, self.form_key)
        should_save = False

        for field_name, file_obj in request.FILES.items():
            if field_name in ('documento_representacion', 'representacion'):
                paso, json_key, target = 'paso2', 'documento_representacion', updated_paso2
            elif field_name.startswith('doc'):
                paso, json_key, target = 'paso6', field_name, updated_paso6
            else:
                continue  # unknown upload for Form 2A

            if campos_bloqueo is not None and not subsanacion.campo_permitido(campos_bloqueo.get(paso) or {}, json_key):
                continue

            target[json_key] = subir(field_name, file_obj, target.get(json_key))
            should_save = True

        if should_save:
            instance.paso2_data = updated_paso2
            instance.paso6_data = updated_paso6
            instance.save()


class Form2BViewSet(BaseFormViewSet):
    serializer_class = Form2BSubmissionSerializer
    form_model = Form2BSubmission
    form_key = 'form2b'

    def _handle_files(self, request, instance, subir):
        # All Form 2B files go to paso7_data
        updated_paso7 = instance.paso7_data.copy() if instance.paso7_data else {}
        campos_bloqueo = subsanacion.get_campos_observados(instance, self.form_key)
        should_save = False

        for field_name, file_obj in request.FILES.items():
            if campos_bloqueo is not None and not subsanacion.campo_permitido(campos_bloqueo.get('paso7') or {}, field_name):
                continue
            updated_paso7[field_name] = subir(field_name, file_obj, updated_paso7.get(field_name))
            should_save = True

        if should_save:
            instance.paso7_data = updated_paso7
            instance.save()
