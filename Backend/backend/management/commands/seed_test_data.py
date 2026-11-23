"""
Seed the database with realistic test data for analytics dashboard testing.
Usage: python manage.py seed_test_data
"""
import random
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.contrib.auth import get_user_model
from backend.models import Concurso, Postulacion
from subvencion.models import Form2ASubmission, Form2BSubmission
from backend import estados
from subvencion import columnas, datos_ejemplo

User = get_user_model()

INSTITUCIONES = [
    'Club Deportivo Arica', 'Junta de Vecinos Sol Naciente', 'Fundación Tarapacá Solidaria',
    'Centro Cultural Morro de Arica', 'Corporación Educacional del Norte',
    'Asociación Deportiva Chinchorro', 'ONG Desierto Verde', 'Agrupación Social Lluta',
    'Club de Adulto Mayor Las Palmeras', 'Colectivo Artístico Pacífico',
    'Comunidad Indígena Aymara Inti', 'Fundación Infancia Feliz',
]

BANCOS = ['BE', 'BC', 'SA', 'BCI']

FONDOS = [
    'Fondo de Desarrollo Deportivo',
    'Fondo de Cultura y Arte',
    'Fondo Social Comunitario',
    'Fondo de Medioambiente',
    'Fondo de Infancia y Juventud',
]

NOMBRES = ['Juan', 'María', 'Carlos', 'Ana', 'Pedro', 'Sofía', 'Diego', 'Valentina', 'José', 'Camila']
APELLIDOS = ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'López', 'Morales']


class Command(BaseCommand):
    help = 'Seeds the database with realistic test data for the analytics dashboard.'

    def add_arguments(self, parser):
        parser.add_argument('--clear', action='store_true', help='Clear existing test data before seeding')

    def handle(self, *args, **options):
        from django.conf import settings
        from django.core.management.base import CommandError
        if not settings.DEBUG:
            raise CommandError('seed_test_data solo se puede usar con DJANGO_DEBUG=True.')
        if options['clear']:
            self.stdout.write('Clearing existing data...')
            # Forms first: they PROTECT their postulación
            Form2ASubmission.objects.all().delete()
            Form2BSubmission.objects.all().delete()
            Postulacion.objects.all().delete()
            Concurso.objects.all().delete()
            User.objects.filter(email__endswith='@test.muniarica.cl').delete()
            self.stdout.write(self.style.SUCCESS('Cleared.'))

        now = timezone.now()

        # --- 1. CREATE TEST USERS ---
        self.stdout.write('Creating test users...')
        users = []
        for i in range(12):
            nombre = NOMBRES[i % len(NOMBRES)]
            apellido = APELLIDOS[i % len(APELLIDOS)]
            rut_num = str(10000000 + i)
            rut_dv = str(random.randint(0, 9))
            email = f'{nombre.lower()}.{apellido.lower()}{i}@test.muniarica.cl'

            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    'username': rut_num + rut_dv,
                    'primer_nombre': nombre,
                    'primer_apellido': apellido,
                    'rut': rut_num,
                    'rut_verificador': rut_dv,
                    'rut_completo': rut_num + rut_dv,
                    'identification_type': 'rut',
                    'person_type': random.choice(['natural', 'juridica']),
                    'last_login': now - timedelta(days=random.randint(0, 60)),
                }
            )
            if created:
                user.set_password('TestPass123!')
                user.save()
            users.append(user)
        self.stdout.write(self.style.SUCCESS(f'  {len(users)} users ready.'))

        # --- 2. CREATE CONCURSOS ---
        self.stdout.write('Creating concursos...')
        concursos = []
        concurso_configs = [
            {'nombre': 'Concurso Deportivo 2026', 'fondo': FONDOS[0], 'estado': 'activo',
             'apertura_offset': -60, 'cierre_offset': 30},
            {'nombre': 'Concurso Cultural 2026', 'fondo': FONDOS[1], 'estado': 'activo',
             'apertura_offset': -30, 'cierre_offset': 60},
            {'nombre': 'Fondo Social Comunitario 2026', 'fondo': FONDOS[2], 'estado': 'activo',
             'apertura_offset': -15, 'cierre_offset': 45},
            {'nombre': 'Concurso Medioambiental 2025', 'fondo': FONDOS[3], 'estado': 'finalizado',
             'apertura_offset': -365, 'cierre_offset': -300},
            {'nombre': 'Fondo Infancia 2025', 'fondo': FONDOS[4], 'estado': 'finalizado',
             'apertura_offset': -300, 'cierre_offset': -240},
            {'nombre': 'Concurso Deportivo 2025 (Cancelado)', 'fondo': FONDOS[0], 'estado': 'cancelado',
             'apertura_offset': -200, 'cierre_offset': -150},
        ]

        for cfg in concurso_configs:
            c, _ = Concurso.objects.get_or_create(
                nombre=cfg['nombre'],
                defaults={
                    'descripcion': f"Programa de subvenciones municipales — {cfg['fondo']}. "
                                   f"Destinado a organizaciones comunitarias de la comuna de Arica.",
                    'fondo': cfg['fondo'],
                    'fecha_apertura': now + timedelta(days=cfg['apertura_offset']),
                    'fecha_cierre': now + timedelta(days=cfg['cierre_offset']),
                    'estado': cfg['estado'],
                }
            )
            concursos.append(c)
        self.stdout.write(self.style.SUCCESS(f'  {len(concursos)} concursos ready.'))

        # --- 3. CREATE FORM SUBMISSIONS + POSTULACIONES ---
        self.stdout.write('Creating form submissions and postulaciones...')
        created_count = 0

        status_distribution = {
            estados.ENVIADA: 8,
            estados.ADMISIBLE: 10,
            estados.NO_ADMISIBLE: 5,
            estados.REQUIERE_SUBSANACION: 4,
            estados.BORRADOR: 6,
            estados.EN_REVISION: 3,
        }

        status_pool = []
        for status, count in status_distribution.items():
            status_pool.extend([status] * count)
        random.shuffle(status_pool)

        idx = 0
        active_concursos = concursos[:5]  # Skip the cancelled one
        used_pairs = set()

        for user in users:
            # Each user applies to 3-5 concursos
            num_concursos = random.randint(3, min(5, len(active_concursos)))
            user_concursos = random.sample(active_concursos, num_concursos)

            for concurso in user_concursos:
                pair = (user.id, concurso.id)
                if pair in used_pairs:
                    continue
                used_pairs.add(pair)

                target_status = status_pool[idx % len(status_pool)]
                idx += 1

                inst = random.choice(INSTITUCIONES)
                monto = random.choice([500000, 1000000, 1500000, 2000000, 3000000, 5000000])
                # Same shape the real forms store (validated against the v1 JSON Schemas in tests)
                datos_2a = datos_ejemplo.form2a(inst, monto, banco=random.choice(BANCOS))
                datos_2b = datos_ejemplo.form2b(f'Proyecto {inst} - {concurso.fondo}', monto)

                days_ago = random.randint(5, 90)
                envio_date = now - timedelta(days=days_ago)
                enviados = target_status != estados.BORRADOR
                # In a subsanación the reviewer unlocked the F-2.A, so it is no longer complete
                form2a_completo = enviados and target_status != estados.REQUIERE_SUBSANACION

                postulacion = Postulacion.objects.create(
                    usuario=user, concurso=concurso,
                    estado=target_status,
                    form2a_completado=form2a_completo,
                    form2b_completado=enviados,
                    form2a_fecha_completado=envio_date if enviados else None,
                    form2b_fecha_completado=envio_date if enviados else None,
                    fecha_envio=envio_date if enviados else None,
                    comentarios_admin='Documentación incompleta, favor adjuntar certificados.' if target_status in (estados.NO_ADMISIBLE, estados.REQUIERE_SUBSANACION) else '',
                    fecha_subsanacion=(now - timedelta(days=random.randint(1, 14))) if target_status == estados.REQUIERE_SUBSANACION else None,
                )

                form2a = Form2ASubmission.objects.create(postulacion=postulacion, **datos_2a)
                form2b = Form2BSubmission.objects.create(postulacion=postulacion, **datos_2b)
                columnas.sincronizar(postulacion, 'form2a', form2a)
                columnas.sincronizar(postulacion, 'form2b', form2b)
                created_count += 1

        self.stdout.write(self.style.SUCCESS(
            f'  {created_count} postulaciones created across {len(concursos)} concursos.'
        ))
        self.stdout.write(self.style.SUCCESS('\n✅ Seed data complete! Analytics dashboard should now be populated.'))
