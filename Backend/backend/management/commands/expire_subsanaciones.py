"""
Management command that declares no admisible the postulaciones whose
subsanación window expired without corrections.
The scheduler runs it every hour (manage.py tareas_programadas); it can also be
run by hand: python manage.py expire_subsanaciones
"""
import logging

from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from backend.models import Postulacion
from backend import estados
from backend.maquina_estados import cambiar_estado, ErrorDeDominio

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Declara no admisibles las postulaciones que superaron el plazo de 15 días para subsanar.'

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=Postulacion.DIAS_LIMITE_SUBSANACION)
        motivo = Postulacion.MOTIVO_VENCIMIENTO

        expired = Postulacion.objects.filter(
            estado=estados.REQUIERE_SUBSANACION,
            fecha_subsanacion__isnull=False,
            fecha_subsanacion__lte=cutoff,
        ).select_related('usuario')

        if not expired.exists():
            self.stdout.write(self.style.SUCCESS('No hay subsanaciones vencidas.'))
            return

        count = errores = 0
        for p in expired:
            try:
                # The state machine records the history and queues the applicant's email.
                # The forms lock themselves: they are only editable while the postulación is.
                cambiar_estado(p, estados.NO_ADMISIBLE, None, motivo=motivo,
                               origen=estados.ORIGEN_SISTEMA_VENCIMIENTO)
            except ErrorDeDominio:
                # Re-submitted (or changed) since the query ran: nothing to expire
                continue
            except Exception:
                # One bad row must not stop the batch: the others still expire, and
                # this one (rolled back) is tried again on the next run
                errores += 1
                logger.exception(f'No se pudo declarar vencida la postulación {p.id}')
                continue
            count += 1
            self.stdout.write(f'  Vencida: postulación {p.codigo_folio or p.id} ({p.usuario.email})')

        self.stdout.write(self.style.SUCCESS(f'{count} {"postulación declarada" if count == 1 else "postulaciones declaradas"} no admisible por plazo vencido.'))
        if errores:
            self.stdout.write(self.style.ERROR(
                f'{errores} con error (detalle en el log): se reintentan en la próxima ejecución.'))
