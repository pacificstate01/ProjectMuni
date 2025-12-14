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
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        instance = serializer.save()

        if self.request.FILES:
            print(f"📂 [Form 2B] Archivos recibidos: {self.request.FILES.keys()}")

            # Get current JSONs
            # Note: We assume 'justificacionServicios' and 'justificacionRemuneraciones' 
            # are objects inside 'paso7_data'.
            
            updated_paso7 = instance.paso7_data.copy() if instance.paso7_data else {}
            
            # Ensure internal structure exists
            if 'formData' not in updated_paso7: updated_paso7['formData'] = {}
            if 'justificacionServicios' not in updated_paso7['formData']: 
                updated_paso7['formData']['justificacionServicios'] = {'archivos': []}
            if 'justificacionRemuneraciones' not in updated_paso7['formData']: 
                updated_paso7['formData']['justificacionRemuneraciones'] = {'archivos': []}

            # Helper to append URL to specific array
            def append_file_url(section, url):
                current_list = updated_paso7['formData'][section].get('archivos', [])
                if isinstance(current_list, list):
                    current_list.append(url)
                else:
                    updated_paso7['formData'][section]['archivos'] = [url]

            for field_name, file_obj in self.request.FILES.items():
                # Save File
                ext = os.path.splitext(file_obj.name)[1]
                filename = f"{field_name}{ext}" # e.g. servicios_file_12345.pdf
                file_path = f"uploads/concurso_{instance.concurso_id}/form2b_user_{instance.user_id}/{filename}"
                saved_path = default_storage.save(file_path, ContentFile(file_obj.read()))
                file_url = default_storage.url(saved_path)

                # Route to correct array based on Prefix
                if field_name.startswith('servicios_file'):
                    append_file_url('justificacionServicios', file_url)
                elif field_name.startswith('remuneraciones_file'):
                    append_file_url('justificacionRemuneraciones', file_url)

            instance.paso7_data = updated_paso7
            instance.save()