"""
Temporary lock of an account after repeated failed logins.

The per-IP throttle (LoginRateThrottle) doesn't stop someone who tries the
same account from many IPs. Here the failures are counted per account
identifier (RUT or email, as typed): after LOGIN_MAX_INTENTOS failures within
LOGIN_BLOQUEO_MINUTOS, the account is locked for LOGIN_BLOQUEO_MINUTOS, even
for the right password. A successful login clears the count.

Identifiers that don't belong to any account are counted and locked the same
way, so the answers don't reveal which accounts exist. The counts live in the
shared cache (settings.CACHES, in the database), the same for every gunicorn
worker.
"""
import hashlib
import logging
import math
import time

from django.conf import settings
from django.core.cache import cache
from rest_framework import status
from rest_framework.response import Response

logger = logging.getLogger(__name__)


def _max_intentos():
    return getattr(settings, 'LOGIN_MAX_INTENTOS', 5)


def _duracion():
    return getattr(settings, 'LOGIN_BLOQUEO_MINUTOS', 15) * 60


def _claves(identificador):
    # Hashed: the cache key stays short and safe whatever was typed
    h = hashlib.sha256(str(identificador or '').strip().lower().encode()).hexdigest()
    return f'login_fallos:{h}', f'login_bloqueo:{h}'


def segundos_bloqueado(identificador):
    """Seconds left of the lock on this identifier; 0 if it isn't locked."""
    _, clave_bloqueo = _claves(identificador)
    hasta = cache.get(clave_bloqueo)
    return max(0, math.ceil(hasta - time.time())) if hasta else 0


def registrar_fallo(identificador):
    """Counts a failed login; the last allowed failure locks the identifier."""
    clave_fallos, clave_bloqueo = _claves(identificador)
    ahora = time.time()
    previo = cache.get(clave_fallos)
    # The window starts with the first failure: its expiry doesn't move with each new one
    desde = previo['desde'] if previo else ahora
    fallos = (previo['fallos'] if previo else 0) + 1
    if fallos >= _max_intentos():
        cache.set(clave_bloqueo, ahora + _duracion(), _duracion())
        cache.delete(clave_fallos)
        logger.warning('Inicio de sesión bloqueado %d minutos tras %d intentos fallidos',
                       _duracion() // 60, fallos)
        return
    restante = max(1, math.ceil(desde + _duracion() - ahora))
    cache.set(clave_fallos, {'fallos': fallos, 'desde': desde}, restante)


def limpiar(identificador):
    """A successful login: forget the failures."""
    cache.delete_many(_claves(identificador))


def respuesta_bloqueo(segundos):
    """429 with the wait, in the same shape for both logins ("detail" and "error")."""
    minutos = max(1, math.ceil(segundos / 60))
    espera = '1 minuto' if minutos == 1 else f'{minutos} minutos'
    # Impersonal: both logins show it (the applicant's says tú, the staff's usted)
    mensaje = f'Demasiados intentos fallidos con esta cuenta. Se puede volver a intentar en {espera}.'
    return Response({'detail': mensaje, 'error': mensaje}, status=status.HTTP_429_TOO_MANY_REQUESTS,
                    headers={'Retry-After': str(segundos)})
