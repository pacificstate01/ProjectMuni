"""
Private file access for form uploads.

Files live in private storage (MinIO in production) and are never served
publicly. The forms store only the storage path of each file, e.g.
"uploads/concurso_6/form2a_user_14/doc1_24.pdf". When a form is returned to
someone allowed to read it (its owner or a reviewer), every stored path is
replaced by a signed, expiring URL to `servir_archivo`, which streams the file
from storage.

Older rows stored "/media/..." or absolute URLs; they're recognised by the same
path pattern, so they keep working.
"""
import logging
import mimetypes
import re

from django.core import signing
from django.core.files.storage import default_storage
from django.http import FileResponse, Http404, HttpResponseForbidden
from django.urls import reverse

logger = logging.getLogger(__name__)

URL_MAX_AGE = 4 * 60 * 60  # signed links stay valid for 4 hours
_SIGNER = signing.TimestampSigner(salt='subvencion.archivos')

# A stored file path, wherever it appears inside a string (old URL formats included)
PATH_RE = re.compile(r'(uploads/concurso_\d+/form2[ab]_user_\d+/[A-Za-z0-9_\-]+\.[A-Za-z0-9]{1,5})')


def prefijo(form_key, concurso_id, user_id):
    """Folder that holds the uploads of one applicant's form."""
    return f"uploads/concurso_{concurso_id}/{form_key}_user_{user_id}/"


def _map_strings(value, fn):
    if isinstance(value, str):
        return fn(value)
    if isinstance(value, list):
        return [_map_strings(v, fn) for v in value]
    if isinstance(value, dict):
        return {k: _map_strings(v, fn) for k, v in value.items()}
    return value


def normalizar(data, prefix):
    """
    Before saving: turns any file URL back into its storage path, and drops
    references to files outside the applicant's own folder, so nobody can point
    their form at another applicant's documents.
    """
    def fn(text):
        match = PATH_RE.search(text)
        if not match:
            return text
        path = match.group(1)
        return path if path.startswith(prefix) else ''
    return _map_strings(data, fn)


def rutas_en(*valores):
    """Every stored file path referenced anywhere inside the given JSON values."""
    rutas = set()

    def fn(text):
        rutas.update(PATH_RE.findall(text))
        return text
    for valor in valores:
        _map_strings(valor, fn)
    return rutas


def rutas_referenciadas():
    """
    Paths referenced by any form, plus the snapshots kept in a subsanación's
    observations (the reviewer may still need the previous document) and the
    comprobantes de envío (the record of what was sent keeps its documents).
    """
    from backend.models import ComprobanteEnvio, Postulacion
    from .models import Form2ASubmission, Form2BSubmission
    rutas = set()
    for modelo in (Form2ASubmission, Form2BSubmission):
        campos = [f.name for f in modelo._meta.fields if f.name.endswith('_data')]
        for fila in modelo.objects.values_list(*campos).iterator():
            rutas |= rutas_en(*fila)
    for observaciones in Postulacion.objects.exclude(observaciones_campos={}).values_list(
            'observaciones_campos', flat=True).iterator():
        rutas |= rutas_en(observaciones)
    for datos in ComprobanteEnvio.objects.values_list('datos', flat=True).iterator():
        rutas |= rutas_en(datos)
    return rutas


def objetos_en_storage(carpeta='uploads'):
    """Every file stored under `carpeta` (walks the folders; works with local storage and S3/MinIO)."""
    objetos = set()
    pendientes = [carpeta]
    while pendientes:
        actual = pendientes.pop()
        try:
            dirs, files = default_storage.listdir(actual)
        except FileNotFoundError:
            continue
        objetos.update(f'{actual}/{f}' for f in files)
        pendientes.extend(f'{actual}/{d}' for d in dirs)
    return objetos


def borrar(rutas):
    """
    Best-effort delete. A failure only leaves an unreferenced object behind
    (logged; `manage.py verificar_integridad --purgar` removes it later), never
    a reference without its object.
    """
    for ruta in rutas:
        try:
            default_storage.delete(ruta)
        except Exception:
            logger.exception('No se pudo borrar el archivo %s del almacenamiento', ruta)


def url_firmada(request, path):
    ts, sig = _SIGNER.sign(path).rsplit(':', 2)[1:]
    url = reverse('servir_archivo', kwargs={'ts': ts, 'sig': sig, 'path': path})
    return request.build_absolute_uri(url) if request else url


def firmar(data, prefix, request):
    """Before returning a form: replaces the owner's stored paths with signed URLs."""
    def fn(text):
        match = PATH_RE.search(text)
        if not match or not match.group(1).startswith(prefix):
            return text
        return url_firmada(request, match.group(1))
    return _map_strings(data, fn)


def servir_archivo(request, ts, sig, path):
    """Streams a file from private storage if the signed link is valid and not expired."""
    if not PATH_RE.fullmatch(path):
        raise Http404
    try:
        _SIGNER.unsign(f"{path}:{ts}:{sig}", max_age=URL_MAX_AGE)
    except signing.SignatureExpired:
        return HttpResponseForbidden('El enlace expiró. Recargue la página para obtener uno nuevo.')
    except signing.BadSignature:
        return HttpResponseForbidden('Enlace inválido.')

    if not default_storage.exists(path):
        raise Http404

    content_type = mimetypes.guess_type(path)[0] or 'application/octet-stream'
    response = FileResponse(default_storage.open(path, 'rb'), content_type=content_type)
    response['Content-Disposition'] = f'inline; filename="{path.rsplit("/", 1)[-1]}"'
    response['X-Content-Type-Options'] = 'nosniff'
    response['Content-Security-Policy'] = "default-src 'none'; sandbox"
    response['Cache-Control'] = 'private, max-age=300'
    return response
