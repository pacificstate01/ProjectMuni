"""
Management command that declares no admisible the postulaciones whose
subsanación window expired without corrections.
Run via cron job: python manage.py expire_subsanaciones
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from backend.models import Postulacion
from backend import estados
from backend.maquina_estados import cambiar_estado, TransicionInvalida


class Command(BaseCommand):
    help = 'Declara no admisibles las postulaciones que superaron el plazo de 15 días para subsanar.'

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=Postulacion.DIAS_LIMITE_SUBSANACION)
        motivo = (f'[SISTEMA] Declarada no admisible automáticamente por exceder el plazo de '
                  f'{Postulacion.DIAS_LIMITE_SUBSANACION} días para subsanación.')

        expired = Postulacion.objects.filter(
            estado=estados.REQUIERE_SUBSANACION,
            fecha_subsanacion__isnull=False,
            fecha_subsanacion__lte=cutoff,
        ).select_related('usuario')

        if not expired.exists():
            self.stdout.write(self.style.SUCCESS('No expired subsanaciones found.'))
            return

        count = 0
        for p in expired:
            try:
                # The state machine records the history and emails the applicant after commit.
                # The forms lock themselves: they are only editable while the postulación is.
                cambiar_estado(p, estados.NO_ADMISIBLE, None, motivo=motivo,
                               origen=estados.ORIGEN_SISTEMA_VENCIMIENTO)
            except TransicionInvalida:
                # Re-submitted (or changed) since the query ran: nothing to expire
                continue
            count += 1
            self.stdout.write(f'  Expired: Postulación #{p.id} ({p.usuario.email})')

        self.stdout.write(self.style.SUCCESS(f'Declared no admisible {count} expired subsanaciones.'))
