"""
DRF exception handler. Everything goes through DRF's own handler; only the
throttling message is rewritten, because its translation keeps the English
word "throttled".
"""
import math

from rest_framework.exceptions import Throttled
from rest_framework.views import exception_handler


def _espera(segundos):
    if segundos < 90:
        return '1 segundo' if segundos == 1 else f'{segundos} segundos'
    minutos = math.ceil(segundos / 60)
    return '1 minuto' if minutos == 1 else f'{minutos} minutos'


def manejador_excepciones(exc, context):
    if isinstance(exc, Throttled):
        if exc.wait is None:
            exc.detail = 'Demasiadas solicitudes. Intente nuevamente más tarde.'
        else:
            exc.detail = f'Demasiadas solicitudes. Se puede volver a intentar en {_espera(math.ceil(exc.wait))}.'
    return exception_handler(exc, context)
