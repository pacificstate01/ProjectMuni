"""
Health check: GET /api/health/ -> 200 {"status": "ok"} when the database answers,
503 otherwise. Used by Docker's healthcheck and by external uptime monitors.

It's a middleware, not a view, so it answers before Django validates the Host
header: Docker probes the container as "localhost", which isn't (and shouldn't
be) in ALLOWED_HOSTS. It reveals nothing beyond up/down.
"""
import logging

from django.db import connection
from django.http import JsonResponse

logger = logging.getLogger(__name__)

HEALTH_PATH = '/api/health/'


class HealthCheckMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path != HEALTH_PATH or request.method not in ('GET', 'HEAD'):
            return self.get_response(request)
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
        except Exception:
            logger.exception('Health check: la base de datos no responde')
            return JsonResponse({'status': 'error'}, status=503)
        return JsonResponse({'status': 'ok'})
