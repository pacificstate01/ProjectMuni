from django.db import models

from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    rut = models.CharField(max_length=20, blank=True, null=True)
    passport = models.CharField(max_length=50, blank=True, null=True)
    primer_nombre = models.CharField(max_length=100)
    segundo_nombre = models.CharField(max_length=100, blank=True, null=True)
    primer_apellido = models.CharField(max_length=100)
    segundo_apellido = models.CharField(max_length=100, blank=True, null=True)
    telefono = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(unique=True)


    def __str__(self):
        return f"{self.primer_nombre} {self.primer_apellido}"

    class Meta:
        db_table = 'custom_user'
