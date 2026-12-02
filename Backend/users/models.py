from django.contrib.auth.models import AbstractUser
from django.db import models

class CustomUser(AbstractUser):

    identification_type = models.CharField(max_length=20, choices=[
        ('rut', 'RUT'),
        ('passport', 'Pasaporte')
    ], default='rut')
    
    rut = models.CharField(max_length=20, blank=True, null=True)
    rut_verificador = models.CharField(max_length=1, blank=True, null=True)
    rut_completo = models.CharField(max_length=20, blank=True, null=True, unique=True)
    passport = models.CharField(max_length=50, blank=True, null=True)
    

    person_type = models.CharField(max_length=20, choices=[
        ('natural', 'Persona Natural'),
        ('juridica', 'Persona Jurídica')
    ], default='natural')

    primer_nombre = models.CharField(max_length=100, blank=True, null=True)
    segundo_nombre = models.CharField(max_length=100, blank=True, null=True)
    primer_apellido = models.CharField(max_length=100, blank=True, null=True)
    segundo_apellido = models.CharField(max_length=100, blank=True, null=True)
    
    razon_social = models.CharField(max_length=255, blank=True, null=True)
    email = models.EmailField(unique=True)
    is_inspector = models.BooleanField(default=False)
    can_create_admins = models.BooleanField(default=False)
    must_change_password = models.BooleanField(default=False)
    created_by = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True)

    def __str__(self):
        name = f"{self.primer_nombre or ''} {self.primer_apellido or ''}".strip() or self.email
        if self.is_inspector:
            role = "Inspector Jefe" if self.can_create_admins else "Revisor"
            return f"{role} - {name}"
        return name
    
    @property
    def is_admin_user(self):
        return self.is_superuser or self.is_inspector

    class Meta:
        db_table = 'custom_user'
        # How Django names it in its own messages ("Ya existe usuario con este ...")
        verbose_name = 'usuario'
        verbose_name_plural = 'usuarios'