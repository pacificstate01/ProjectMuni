"""
Management command that declares no admisible the postulaciones whose
subsanación window expired without corrections.
Run via cron job: python manage.py expire_subsanaciones
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from backend.models import Postulacion
from backend import notificaciones, estados


class Command(BaseCommand):
    help = 'Declara no admisibles las postulaciones que superaron el plazo de 15 días para subsanar.'

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=Postulacion.DIAS_LIMITE_SUBSANACION)
        origen, destino = estados.TRANSICIONES[estados.VENCER_SUBSANACION]

        expired = Postulacion.objects.filter(
            estado__in=origen,
            fecha_subsanacion__isnull=False,
            fecha_subsanacion__lte=cutoff,
        )

        count = expired.count()

        if count == 0:
            self.stdout.write(self.style.SUCCESS('No expired subsanaciones found.'))
            return

        for p in expired:
            p.estado = destino
            p.comentarios_admin = (
                (p.comentarios_admin or '') +
                f'\n[SISTEMA] Declarada no admisible automáticamente por exceder el plazo de '
                f'{Postulacion.DIAS_LIMITE_SUBSANACION} días para subsanación.'
            ).strip()
            # The forms lock themselves: they are only editable while the postulación is
            p.save(update_fields=['estado', 'comentarios_admin', 'fecha_actualizacion'])
            notificaciones.resultado(p)
            self.stdout.write(f'  Expired: Postulación #{p.id} ({p.usuario.email})')

        self.stdout.write(self.style.SUCCESS(f'Declared no admisible {count} expired subsanaciones.'))
