"""
Creates the first Inspector Jefe account on a new server.

    ADMIN_EMAIL=jefe@muni.cl ADMIN_PASSWORD='...' python create_users.py

Inspectors do not log in through the citizen portal: they use the admin portal
(/admin on the frontend -> /api/auth/admin/login/), which authenticates by
EMAIL. So username is set to the email, matching the lookup in that view.

ADMIN_RUT is optional and only fills the profile fields (rut, rut_verificador,
rut_completo). It is validated with the same check digit routine the signup
serializer uses.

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
from django.db import transaction
from users import auditoria
from users.models import CustomUser, RegistroCuentaPersonal
from users.serializers import _validate_rut_dv


def _parse_rut(raw):
    """Split '12.345.678-9' into ('12345678', '9') and validate the check digit."""
    cleaned = raw.replace('.', '').replace('-', '').replace(' ', '').upper()
    if len(cleaned) < 2:
        raise SystemExit(f'RUT inválido: {raw}')
    rut_num, dv = cleaned[:-1], cleaned[-1]
    if not rut_num.isdigit():
        raise SystemExit(f'RUT inválido: {raw}')
    if not _validate_rut_dv(rut_num, dv):
        raise SystemExit(f'RUT inválido (dígito verificador incorrecto): {raw}')
    return rut_num, dv


def create_admin():
    email = os.getenv('ADMIN_EMAIL')
    if not email:
        raise SystemExit('Defina ADMIN_EMAIL (y opcionalmente ADMIN_RUT, ADMIN_PASSWORD).')
    email = email.lower()
    if CustomUser.objects.filter(email__iexact=email).exists():
        raise SystemExit(f'Ya existe un usuario con el correo {email}.')

    rut_raw = os.getenv('ADMIN_RUT')
    rut = rut_dv = rut_completo = None
    if rut_raw:
        rut, rut_dv = _parse_rut(rut_raw)
        rut_completo = f'{rut}{rut_dv}'
        if CustomUser.objects.filter(rut_completo=rut_completo).exists():
            raise SystemExit(f'Ya existe un usuario con el RUT {rut_completo}.')

    password = os.getenv('ADMIN_PASSWORD')
    generated = not password
    if generated:
        password = secrets.token_urlsafe(16) + 'aA1@'  # always meets the password policy
    validate_password(password)

    with transaction.atomic():
        admin = CustomUser.objects.create_superuser(username=email, email=email, password=password)
        if rut_completo:
            admin.identification_type = 'rut'
            admin.rut = rut
            admin.rut_verificador = rut_dv
            admin.rut_completo = rut_completo
        admin.is_inspector = True
        admin.can_create_admins = True
        admin.must_change_password = True
        admin.primer_nombre = 'Superadministrador'
        admin.primer_apellido = ''
        admin.save()
        auditoria.registrar(RegistroCuentaPersonal.CREADA, admin, origen='create_users.py')

    print(f'✅ Superadministrador creado: {admin.email}')
    print('   El Inspector Jefe de la municipalidad se crea desde el panel, con esta cuenta.')
    print(f'   Ingreso: /admin con el correo {admin.email}')
    if generated:
        print(f'   Contraseña temporal (se pide cambiarla al primer ingreso): {password}')


if __name__ == '__main__':
    create_admin()
