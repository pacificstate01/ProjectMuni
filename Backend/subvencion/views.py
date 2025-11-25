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

    @action(detail=False, methods=['post'])
    def save_draft(self, request):
        """Save form as draft - allows partial data"""
        data = request.data.copy()
        data['estado'] = 'borrador'
        
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)
        
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        """Submit a draft form"""
        submission = self.get_object()
        if submission.estado == 'borrador':
            submission.estado = 'enviada'
            submission.fecha_envio = timezone.now()
            submission.save()
            
        serializer = self.get_serializer(submission)
        return Response(serializer.data)

    @action(detail=True, methods=['patch'])
    def update_draft(self, request, pk=None):
        """Update an existing draft"""
        submission = self.get_object()
        if submission.estado != 'borrador':
            return Response(
                {"error": "Solo se pueden actualizar borradores"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        serializer = self.get_serializer(submission, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        return Response(serializer.data)
class Form2BViewSet(viewsets.ModelViewSet):
    serializer_class = Form2BSubmissionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Form2BSubmission.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=['post'])
    def save_draft(self, request):
        """Save form as draft - allows partial data"""
        data = request.data.copy()
        data['estado'] = 'borrador'
        
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)
        
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        """Submit a draft form"""
        submission = self.get_object()
        if submission.estado == 'borrador':
            submission.estado = 'enviada'
            submission.fecha_envio = timezone.now()
            submission.save()
            
        serializer = self.get_serializer(submission)
        return Response(serializer.data)

    @action(detail=True, methods=['patch'])
    def update_draft(self, request, pk=None):
        """Update an existing draft"""
        submission = self.get_object()
        if submission.estado != 'borrador':
            return Response(
                {"error": "Solo se pueden actualizar borradores"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        serializer = self.get_serializer(submission, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        return Response(serializer.data)
