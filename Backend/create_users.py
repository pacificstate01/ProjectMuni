"""
Creates the first Inspector Jefe account on a new server.

    ADMIN_EMAIL=jefe@muni.cl ADMIN_PASSWORD='...' python create_users.py

If ADMIN_PASSWORD is not set, a random password is generated and printed once.
The account must change its password on first login. Other inspectors are
created from the app by the Inspector Jefe.
"""
import os
import secrets

import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'BackendMuni.settings')
django.setup()

from django.contrib.auth.password_validation import validate_password
from users.models import CustomUser


def create_admin():
    email = os.getenv('ADMIN_EMAIL')
    if not email:
        raise SystemExit('Defina ADMIN_EMAIL (y opcionalmente ADMIN_PASSWORD).')
    if CustomUser.objects.filter(email__iexact=email).exists():
        raise SystemExit(f'Ya existe un usuario con el correo {email}.')

    password = os.getenv('ADMIN_PASSWORD')
    generated = not password
    if generated:
        password = secrets.token_urlsafe(16)
    validate_password(password)

    admin = CustomUser.objects.create_superuser(username=email, email=email.lower(), password=password)
    admin.is_inspector = True
    admin.can_create_admins = True
    admin.must_change_password = True
    admin.primer_nombre = 'Inspector'
    admin.primer_apellido = 'Jefe'
    admin.save()

    print(f'✅ Inspector Jefe creado: {admin.email}')
    if generated:
        print(f'   Contraseña temporal (se pide cambiarla al primer ingreso): {password}')


if __name__ == '__main__':
    create_admin()
