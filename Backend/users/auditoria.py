"""
Records every change to a staff account (RegistroCuentaPersonal): creation,
disabling and enabling. Call it inside the transaction of the change, so the
change and its record are saved together or not at all.
"""
from .models import RegistroCuentaPersonal


def rol(user):
    if user.is_superuser:
        return 'Superadministrador'
    return 'Inspector Jefe' if user.can_create_admins else 'Revisor'


def describir(user):
    """'Name (email)', so a row still says who it was if the account is deleted."""
    nombre = ' '.join(p for p in (user.primer_nombre, user.primer_apellido) if p)
    return f'{nombre} ({user.email})' if nombre else user.email


def registrar(accion, cuenta, actor=None, origen='comando del servidor'):
    """actor None: a server command, described by `origen`."""
    return RegistroCuentaPersonal.objects.create(
        accion=accion,
        actor=actor,
        actor_descripcion=f'{describir(actor)} [{rol(actor)}]' if actor else origen,
        cuenta=cuenta,
        cuenta_descripcion=describir(cuenta),
        rol=rol(cuenta),
    )
