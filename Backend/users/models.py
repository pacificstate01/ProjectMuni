# users/models.py
from django.contrib.auth.models import AbstractUser
from django.db import models

class CustomUser(AbstractUser):
    # Identification fields
    identification_type = models.CharField(max_length=20, choices=[
        ('rut', 'RUT'),
        ('passport', 'Pasaporte')
    ], default='rut')
    
    rut = models.CharField(max_length=20, blank=True, null=True)
    rut_verificador = models.CharField(max_length=1, blank=True, null=True)
    rut_completo = models.CharField(max_length=20, blank=True, null=True)
    passport = models.CharField(max_length=50, blank=True, null=True)
    
    # Person type
    person_type = models.CharField(max_length=20, choices=[
        ('natural', 'Persona Natural'),
        ('juridica', 'Persona Jurídica')
    ], default='natural')
    
    # Names (for persona natural)
    primer_nombre = models.CharField(max_length=100, blank=True, null=True)
    segundo_nombre = models.CharField(max_length=100, blank=True, null=True)
    primer_apellido = models.CharField(max_length=100, blank=True, null=True)
    segundo_apellido = models.CharField(max_length=100, blank=True, null=True)
    
    # Razon social (for persona juridica)
    razon_social = models.CharField(max_length=255, blank=True, null=True)
    
    # Contact
    email = models.EmailField(unique=True)
    
    def __str__(self):
        if self.person_type == 'natural':
            return f"{self.primer_nombre} {self.primer_apellido}"
        else:
            return self.razon_social or self.username

    class Meta:
        db_table = 'custom_user'