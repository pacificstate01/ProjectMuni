import os
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from rest_framework.response import Response
from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from .models import Form2ASubmission, Form2BSubmission
from .serializers import Form2ASubmissionSerializer, Form2BSubmissionSerializer

class Form2AViewSet(viewsets.ModelViewSet):
    serializer_class = Form2ASubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.is_staff or (hasattr(user, 'can_create_admins') and user.can_create_admins):
            queryset = Form2ASubmission.objects.all()
        else:
            queryset = Form2ASubmission.objects.filter(user=user)

        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        return queryset.order_by('-id')

    # --- HELPER FUNCTION TO SAVE FILES (Reusable) ---
    def _handle_files(self, request, instance):
        if not request.FILES:
            print("❌ [Form2A] No physical files found in request.")
            return

        print(f"📂 [Form2A] Files Received: {list(request.FILES.keys())}")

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
            
            print(f"💾 File Saved: {file_url}")

            # 3. Map to JSON
            if field_name == 'documento_representacion' or 'representacion' in field_name:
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
            print("🎉 [Form2A] Files linked to database JSON.")

    # --- CREATE (Used when saving new draft) ---
    def perform_create(self, serializer):
        # 1. Save the basic form data first
        instance = serializer.save(user=self.request.user)
        # 2. THEN handle the files
        self._handle_files(self.request, instance)

    # --- UPDATE (Used when editing) ---
    def perform_update(self, serializer):
        # 1. Save the basic form data first
        instance = serializer.save()
        # 2. THEN handle the files
        self._handle_files(self.request, instance)


class Form2BViewSet(viewsets.ModelViewSet):
    serializer_class = Form2BSubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.is_staff or (hasattr(user, 'can_create_admins') and user.can_create_admins):
            queryset = Form2BSubmission.objects.all()
        else:
            queryset = Form2BSubmission.objects.filter(user=user)

        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        return queryset.order_by('-id')

    # --- REUSABLE FILE HANDLER FOR FORM 2B ---
    def _handle_files(self, request, instance):
        if not request.FILES:
            return

        print(f"📂 [Form2B] Files Received: {list(request.FILES.keys())}")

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
            
            print(f"💾 File Saved: {file_url}")

            # 3. Map to JSON (All Form 2B files go to paso7_data)
            updated_paso7[field_name] = file_url
            should_save = True

        # 4. Save Instance
        if should_save:
            instance.paso7_data = updated_paso7
            instance.save()
            print("🎉 [Form2B] Files linked to database JSON.")

    def perform_create(self, serializer):
        instance = serializer.save(user=self.request.user)
        self._handle_files(self.request, instance)

    def perform_update(self, serializer):
        instance = serializer.save()
        self._handle_files(self.request, instance)