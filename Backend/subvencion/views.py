from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Form2ASubmission, Form2BSubmission
from .serializers import Form2ASubmissionSerializer, Form2BSubmissionSerializer

class Form2AViewSet(viewsets.ModelViewSet):
    serializer_class = Form2ASubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        
        # Start with user's forms
        queryset = Form2ASubmission.objects.filter(user=user)
        
        # Filter by concurso if provided in query params
        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        return queryset
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class Form2BViewSet(viewsets.ModelViewSet):
    serializer_class = Form2BSubmissionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        
        # Start with user's forms
        queryset = Form2BSubmission.objects.filter(user=user)
        
        # Filter by concurso if provided in query params
        concurso_id = self.request.query_params.get('concurso')
        if concurso_id:
            queryset = queryset.filter(concurso_id=concurso_id)
        
        return queryset
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
