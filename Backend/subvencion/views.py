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
        # Users can only see their own submissions
        return Form2ASubmission.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        """Submit a draft form"""
        submission = self.get_object()
        if submission.estado == 'borrador':
            submission.estado = 'enviada'
            submission.save()
        serializer = self.get_serializer(submission)
        return Response(serializer.data)

class Form2BViewSet(viewsets.ModelViewSet):
    serializer_class = Form2BSubmissionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Form2BSubmission.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        """Submit a draft form"""
        submission = self.get_object()
        if submission.estado == 'borrador':
            submission.estado = 'enviada'
            submission.save()
        serializer = self.get_serializer(submission)
        return Response(serializer.data)