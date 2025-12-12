from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Form2ASubmission, Form2BSubmission
from .serializers import Form2ASubmissionSerializer, Form2BSubmissionSerializer
from rest_framework.exceptions import PermissionDenied
class Form2AViewSet(viewsets.ModelViewSet):
    serializer_class = Form2ASubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        queryset = Form2ASubmission.objects.filter(user=user)
        
        # If Admin, show all (we did this earlier)
        if user.is_superuser or (hasattr(user, 'can_create_admins') and user.can_create_admins):
            queryset = Form2ASubmission.objects.all()

        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        # KEY CHANGE: Order by ID descending so [0] is always the latest one
        return queryset.order_by('-id')
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
    def perform_update(self, serializer):
        """
        Prevent editing if the form is already sent/frozen.
        """
        instance = self.get_object()
        
        # Logic: If it's NOT a draft and NOT in correction mode, it's locked.
        # Locked statuses: 'enviada', 'en_revision', 'aprobada', 'rechazada'
        if instance.estado != 'borrador' and instance.estado != 'subsanacion':
             raise PermissionDenied(
                "No puedes editar este formulario porque ya fue enviado a postulación."
            )
            
        serializer.save()


class Form2BViewSet(viewsets.ModelViewSet):
    serializer_class = Form2BSubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        queryset = Form2BSubmission.objects.filter(user=user)
        
        # If Admin, show all (we did this earlier)
        if user.is_superuser or (hasattr(user, 'can_create_admins') and user.can_create_admins):
            queryset = Form2BSubmission.objects.all()

        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        # KEY CHANGE: Order by ID descending so [0] is always the latest one
        return queryset.order_by('-id')
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
    def perform_update(self, serializer):
        instance = self.get_object()
        if instance.estado != 'borrador' and instance.estado != 'subsanacion':
             raise PermissionDenied(
                "No puedes editar este formulario porque ya fue enviado a postulación."
            ) 
        serializer.save()
