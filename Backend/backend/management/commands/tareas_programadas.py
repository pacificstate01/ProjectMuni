"""
The periodic jobs of the Docker service `scheduler`, in one long-running process:

- every CORREO_INTERVALO_SEGUNDOS (60 by default): sends the queued emails
  (backend.correo.entregar);
- every hour, starting right away: expire_subsanaciones.

It starts once the backend has applied the migrations (both containers start
together). Each job runs in its own try/except, so a failure (the database
restarting, a bug) is logged and the loop goes on: a failed job runs again on
the next round, the hourly one included. The database connection is refreshed
between rounds. SIGTERM (docker compose stop) ends the loop after the job in
progress.

    python manage.py tareas_programadas            # what the scheduler runs
    python manage.py tareas_programadas --una-vez  # each job once, then exit
"""
import logging
import signal
import threading
import time

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import close_old_connections, connection
from django.db.migrations.executor import MigrationExecutor
from django.utils.module_loading import import_string

from backend import correo

logger = logging.getLogger(__name__)

CADA_HORA = 3600
FALLO = object()  # what _correr returns when the job raised


class Command(BaseCommand):
    help = 'Envía los correos en cola cada minuto y cierra las subsanaciones vencidas cada hora.'

    def add_arguments(self, parser):
        parser.add_argument('--una-vez', action='store_true', help='Corre cada tarea una vez y termina.')

    def handle(self, *args, **opciones):
        self._avisar_configuracion()
        if opciones['una_vez']:
            self._vencimientos()
            self._correos()
            return

        detener = threading.Event()
        for senal in (signal.SIGTERM, signal.SIGINT):
            signal.signal(senal, lambda *_: detener.set())
        self._esperar_migraciones(detener)
        if detener.is_set():
            return  # stopped while waiting
        intervalo = max(settings.CORREO_INTERVALO_SEGUNDOS, 5)
        logger.info(f'Tareas programadas: correos cada {intervalo} s, vencimientos cada hora')

        proximo_vencimiento = time.monotonic()
        while not detener.is_set():
            if time.monotonic() >= proximo_vencimiento:
                corrio = self._vencimientos()
                # every hour; after a failure (e.g. the database restarting), on the next round
                proximo_vencimiento = time.monotonic() + (CADA_HORA if corrio else 0)
            self._correos()
            detener.wait(intervalo)
        logger.info('Tareas programadas: detenido')

    def _correr(self, nombre, tarea):
        """The job's result, or FALLO if it raised (logged; the loop goes on)."""
        self._renovar_conexion()  # a connection the database closed meanwhile is replaced
        try:
            return tarea()
        except Exception:
            logger.exception(f'Falló la tarea "{nombre}"; se reintenta en la próxima vuelta')
            return FALLO
        finally:
            self._renovar_conexion()

    @staticmethod
    def _renovar_conexion():
        if not connection.in_atomic_block:  # never inside a transaction (e.g. a test's)
            close_old_connections()

    def _esperar_migraciones(self, detener):
        """
        The backend applies the migrations when it starts, and the scheduler starts
        at the same time: until they're applied the new tables don't exist yet, so
        it waits for them instead of failing its first rounds.
        """
        avisado = False
        while not detener.is_set():
            self._renovar_conexion()
            try:
                executor = MigrationExecutor(connection)
                pendientes = bool(executor.migration_plan(executor.loader.graph.leaf_nodes()))
            except Exception:
                pendientes = True  # the database isn't reachable yet
            if not pendientes:
                return
            if not avisado:
                logger.info('Tareas programadas: esperando a que el backend aplique las migraciones')
                avisado = True
            detener.wait(5)

    def _vencimientos(self):
        """True if it ran; False if it failed (it's then retried on the next round)."""
        return self._correr('expire_subsanaciones',
                            lambda: call_command('expire_subsanaciones', stdout=self.stdout)) is not FALLO

    def _correos(self):
        resumen = self._correr('enviar correos', correo.entregar)
        if isinstance(resumen, dict) and any(resumen.values()):
            logger.info('Correos: ' + ', '.join(f'{clave} {valor}' for clave, valor in resumen.items() if valor))

    def _avisar_configuracion(self):
        try:
            import_string(settings.EMAIL_BACKEND)
        except ImportError:
            logger.error(f'EMAIL_BACKEND={settings.EMAIL_BACKEND} no existe: los correos quedan en cola sin enviarse. '
                         'Use smtp, console o la ruta completa de un backend de Django.')
            return
        if settings.EMAIL_BACKEND.endswith('console.EmailBackend'):
            logger.warning('EMAIL_BACKEND=console: los correos solo se imprimen en este log, no se envían. '
                           'Para enviarlos de verdad: EMAIL_BACKEND=smtp y los datos EMAIL_* en el .env.')
