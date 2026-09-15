import os
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from rest_framework.response import Response
from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from .models import Form2ASubmission, Form2BSubmission, DocumentoAdjunto
from .serializers import Form2ASubmissionSerializer, Form2BSubmissionSerializer, DocumentoAdjuntoSerializer
from django.utils import timezone
from rest_framework.parsers import MultiPartParser, FormParser

class DocumentoAdjuntoViewSet(viewsets.ModelViewSet):
    serializer_class = DocumentoAdjuntoSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.is_staff or user.can_create_admins:
            return DocumentoAdjunto.objects.all().order_by('-fecha_subida')
        # Only allow users to see their own documents based on postulacion ownership
        return DocumentoAdjunto.objects.filter(postulacion__usuario=user).order_by('-fecha_subida')

    def perform_create(self, serializer):
        # We also want to record the file size in bytes
        file_obj = self.request.FILES.get('archivo')
        tamano = file_obj.size if file_obj else None
        serializer.save(tamano_bytes=tamano)


class Form2AViewSet(viewsets.ModelViewSet):
    serializer_class = Form2ASubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.is_staff or user.can_create_admins:
            queryset = Form2ASubmission.objects.select_related('user', 'concurso').all()
        else:
            queryset = Form2ASubmission.objects.select_related('user', 'concurso').filter(user=user)

        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        return queryset.order_by('-id')

    def check_object_permissions(self, request, obj):
        """Ensure regular users can only modify their own submissions."""
        super().check_object_permissions(request, obj)
        user = request.user
        if not (user.is_superuser or user.is_staff or user.can_create_admins):
            if obj.user != user:
                raise PermissionDenied('No tiene permisos para modificar este formulario.')
                
            if request.method in ['PUT', 'PATCH'] and obj.estado not in ['borrador', 'subsanacion']:
                raise PermissionDenied('Este formulario ya ha sido enviado y no puede ser modificado.')

    def destroy(self, request, *args, **kwargs):
        """Only admins can delete form submissions."""
        if not (request.user.is_superuser or request.user.is_staff or request.user.can_create_admins):
            raise PermissionDenied('No tiene permisos para eliminar formularios.')
        return super().destroy(request, *args, **kwargs)

    # --- HELPER FUNCTION TO SAVE FILES (Reusable) ---
    def _handle_files(self, request, instance):
        if not request.FILES:
            return

        # Prepare JSON copies
        updated_paso2 = instance.paso2_data.copy() if instance.paso2_data else {}
        updated_paso6 = instance.paso6_data.copy() if instance.paso6_data else {}
        should_save = False

        # Step 6 Field List
        STEP_6_FIELDS = [
            'doc1', 'doc2', 'doc3', 'doc4', 'doc5', 'doc6', 'doc7',
            'doc8', 'doc9', 'doc10', 'doc11', 'doc12', 'doc13', 'doc14'
        ]

        for field_name, file_obj in request.FILES.items():
            # 1. Generate path
            ext = os.path.splitext(file_obj.name)[1]
            filename = f"{field_name}_{instance.id}{ext}"
            file_path = f"uploads/concurso_{instance.concurso_id}/form2a_user_{instance.user_id}/{filename}"

            # 2. Save to Disk
            if default_storage.exists(file_path):
                default_storage.delete(file_path)
            saved_path = default_storage.save(file_path, ContentFile(file_obj.read()))
            file_url = default_storage.url(saved_path)

            # 3. Map to JSON — Bug 3.3 fix: explicit parentheses for operator precedence
            if field_name == 'documento_representacion' or field_name == 'representacion':
                updated_paso2['documento_representacion'] = file_url
                should_save = True
            elif field_name in STEP_6_FIELDS or field_name.startswith('doc'):
                updated_paso6[field_name] = file_url
                should_save = True

        # 4. Save Instance
        if should_save:
            instance.paso2_data = updated_paso2
            instance.paso6_data = updated_paso6
            instance.save()

    # --- CREATE (Used when saving new draft) ---
    def perform_create(self, serializer):
        instance = serializer.save(user=self.request.user)
        # Bug 3.4 fix: Set fecha_envio when submitting
        if instance.estado == 'enviada' and not instance.fecha_envio:
            instance.fecha_envio = timezone.now()
            instance.save(update_fields=['fecha_envio'])
        self._handle_files(self.request, instance)

    # --- UPDATE (Used when editing) ---
    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.estado == 'enviada' and not instance.fecha_envio:
            instance.fecha_envio = timezone.now()
            instance.save(update_fields=['fecha_envio'])
        self._handle_files(self.request, instance)


class Form2BViewSet(viewsets.ModelViewSet):
    serializer_class = Form2BSubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.is_staff or user.can_create_admins:
            queryset = Form2BSubmission.objects.select_related('user', 'concurso').all()
        else:
            queryset = Form2BSubmission.objects.select_related('user', 'concurso').filter(user=user)

        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        return queryset.order_by('-id')

    def check_object_permissions(self, request, obj):
        """Ensure regular users can only modify their own submissions."""
        super().check_object_permissions(request, obj)
        user = request.user
        if not (user.is_superuser or user.is_staff or user.can_create_admins):
            if obj.user != user:
                raise PermissionDenied('No tiene permisos para modificar este formulario.')
                
            if request.method in ['PUT', 'PATCH'] and obj.estado not in ['borrador', 'subsanacion']:
                raise PermissionDenied('Este formulario ya ha sido enviado y no puede ser modificado.')

    def destroy(self, request, *args, **kwargs):
        """Only admins can delete form submissions."""
        if not (request.user.is_superuser or request.user.is_staff or request.user.can_create_admins):
            raise PermissionDenied('No tiene permisos para eliminar formularios.')
        return super().destroy(request, *args, **kwargs)

    # --- REUSABLE FILE HANDLER FOR FORM 2B ---
    def _handle_files(self, request, instance):
        if not request.FILES:
            return

        # Prepare JSON copy for Step 7
        updated_paso7 = instance.paso7_data.copy() if instance.paso7_data else {}
        should_save = False

        for field_name, file_obj in request.FILES.items():
            # 1. Generate path
            ext = os.path.splitext(file_obj.name)[1]
            filename = f"{field_name}_{instance.id}{ext}"
            file_path = f"uploads/concurso_{instance.concurso_id}/form2b_user_{instance.user_id}/{filename}"

            # 2. Save to Disk
            if default_storage.exists(file_path):
                default_storage.delete(file_path)
            saved_path = default_storage.save(file_path, ContentFile(file_obj.read()))
            file_url = default_storage.url(saved_path)

            # 3. Map to JSON (All Form 2B files go to paso7_data)
            updated_paso7[field_name] = file_url
            should_save = True

        # 4. Save Instance
        if should_save:
            instance.paso7_data = updated_paso7
            instance.save()

    def perform_create(self, serializer):
        instance = serializer.save(user=self.request.user)
        # Bug 3.4 fix: Set fecha_envio when submitting
        if instance.estado == 'enviada' and not instance.fecha_envio:
            instance.fecha_envio = timezone.now()
            instance.save(update_fields=['fecha_envio'])
        self._handle_files(self.request, instance)

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.estado == 'enviada' and not instance.fecha_envio:
            instance.fecha_envio = timezone.now()
            instance.save(update_fields=['fecha_envio'])
        self._handle_files(self.request, instance)