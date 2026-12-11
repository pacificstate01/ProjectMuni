"""
A Chilean RUT as people read it, and as they type it in a search box.

It is stored in two shapes: the institution of a postulación as "76354771-K"
(Postulacion.rut_institucion) and an account as "12345678K"
(CustomUser.rut_completo). Screens, exports and emails show both as
"76.354.771-K"; a search finds them however the RUT was typed.
"""
import re

from django.db.models import Value
from django.db.models.functions import Replace

_RUT = re.compile(r'(\d{7,8})-?([\dK])')
_BUSQUEDA_RUT = re.compile(r'[\d.\-]*\d[\d.\-]*[kK]?')


def formatear_rut(valor):
    """'76354771-K', '76354771K' or '76.354.771-k' -> '76.354.771-K'. Anything else stays as it was."""
    texto = str(valor or '').strip()
    m = _RUT.fullmatch(texto.replace('.', '').upper())
    if not m:
        return texto
    return f'{int(m[1]):,}'.replace(',', '.') + f'-{m[2]}'


def rut_compacto(termino):
    """
    A search term written like a RUT ("76.354.771-k", "76354771-K", "763547"),
    without dots or hyphen and in capitals ("76354771K"), to compare with a RUT
    stored without them. None when the term isn't RUT-like (a name, an email...).
    """
    texto = str(termino or '').strip()
    if not _BUSQUEDA_RUT.fullmatch(texto):
        return None
    return re.sub(r'[.\-]', '', texto).upper() or None


def sin_guion(campo):
    """A RUT column without its hyphen, to compare with rut_compacto() (annotate a queryset with it)."""
    return Replace(campo, Value('-'), Value(''))
