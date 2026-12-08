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

class RegistroCuentaPersonal(models.Model):
    """
    Audit trail of the staff accounts: who created, disabled or enabled each
    one, and when. Append-only (users.auditoria writes it, in the same
    transaction as the change). Names are copied as text, so a row still says
    who it was if an account is deleted later.
    """
    CREADA = 'creada'
    DESHABILITADA = 'deshabilitada'
    ACTIVADA = 'activada'
    ACCIONES = [(CREADA, 'Creada'), (DESHABILITADA, 'Deshabilitada'), (ACTIVADA, 'Activada')]

    fecha = models.DateTimeField(auto_now_add=True, db_index=True)
    accion = models.CharField(max_length=20, choices=ACCIONES)
    # Who did it; empty for a server command (create_users.py)
    actor = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True,
                              related_name='acciones_sobre_cuentas')
    actor_descripcion = models.CharField(max_length=255)
    cuenta = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True,
                               related_name='registro_de_cuenta')
    cuenta_descripcion = models.CharField(max_length=255)
    rol = models.CharField(max_length=30)  # the account's role at that moment

    class Meta:
        db_table = 'registro_cuenta_personal'
        ordering = ['-fecha', '-id']
        verbose_name = 'registro de cuenta de personal'
        verbose_name_plural = 'registro de cuentas de personal'

    def __str__(self):
        return f'{self.fecha:%d-%m-%Y %H:%M} {self.actor_descripcion}: {self.accion} {self.cuenta_descripcion}'
