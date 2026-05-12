"""
Management command to auto-reject expired subsanación postulaciones.
Run via cron job: python manage.py expire_subsanaciones
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from backend.models import Postulacion


class Command(BaseCommand):
    help = 'Auto-reject postulaciones in subsanación that exceeded the 15-day correction window.'

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=Postulacion.DIAS_LIMITE_SUBSANACION)

        expired = Postulacion.objects.filter(
            estado='subsanacion',
            fecha_subsanacion__isnull=False,
            fecha_subsanacion__lte=cutoff,
        )

        count = expired.count()

        if count == 0:
            self.stdout.write(self.style.SUCCESS('No expired subsanaciones found.'))
            return

        for p in expired:
            p.estado = 'rechazada'
            p.comentarios_admin = (
                (p.comentarios_admin or '') +
                f'\n[SISTEMA] Rechazada automáticamente por exceder el plazo de {Postulacion.DIAS_LIMITE_SUBSANACION} días para subsanación.'
            ).strip()
            p.save(update_fields=['estado', 'comentarios_admin', 'fecha_actualizacion'])
            self.stdout.write(f'  Expired: Postulación #{p.id} ({p.usuario.email})')

        self.stdout.write(self.style.SUCCESS(f'Auto-rejected {count} expired subsanaciones.'))
