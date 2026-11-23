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
from django.db.models.signals import post_save
from backend import estados

User = get_user_model()

INSTITUCIONES = [
    'Club Deportivo Arica', 'Junta de Vecinos Sol Naciente', 'Fundación Tarapacá Solidaria',
    'Centro Cultural Morro de Arica', 'Corporación Educacional del Norte',
    'Asociación Deportiva Chinchorro', 'ONG Desierto Verde', 'Agrupación Social Lluta',
    'Club de Adulto Mayor Las Palmeras', 'Colectivo Artístico Pacífico',
    'Comunidad Indígena Aymara Inti', 'Fundación Infancia Feliz',
]

BANCOS = ['BE', 'BC', 'SA', 'BCI']
TIPOS_CUENTA = ['Cuenta Corriente', 'Cuenta Vista', 'Cuenta de Ahorro']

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
            Postulacion.objects.all().delete()
            Form2ASubmission.objects.all().delete()
            Form2BSubmission.objects.all().delete()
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

        # Disconnect signals to prevent auto-creation of Postulacion records
        from subvencion.signals import handle_form2a_submission, handle_form2b_submission
        post_save.disconnect(handle_form2a_submission, sender=Form2ASubmission)
        post_save.disconnect(handle_form2b_submission, sender=Form2BSubmission)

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
                banco = random.choice(BANCOS)
                tipo_cuenta = random.choice(TIPOS_CUENTA)

                # Build realistic form data
                paso1_data = {
                    'institucion': inst,
                    'rut_institucion': f'{random.randint(70000000, 79999999)}-{random.randint(0,9)}',
                    'direccion': f'Calle {random.choice(["Bolognesi", "Colón", "21 de Mayo", "Baquedano"])} #{random.randint(100, 999)}',
                    'comuna': 'Arica',
                    'telefono': f'+569{random.randint(10000000, 99999999)}',
                    'email': f'contacto@{inst.lower().replace(" ", "")[:15]}.cl',
                    'banco': banco,
                    'tipo_cuenta': tipo_cuenta,
                    'numero_cuenta': str(random.randint(100000000, 999999999)),
                }

                paso5_data = {
                    'nombre_proyecto': f'Proyecto {inst} - {concurso.fondo}',
                    'objetivo_general': f'Fortalecer las capacidades de {inst} en el ámbito de {concurso.fondo.lower()}.',
                    'monto_solicitado': str(random.choice([500000, 1000000, 1500000, 2000000, 3000000, 5000000])),
                    'duracion_meses': str(random.randint(3, 12)),
                }

                form_estado = estados.ENVIADA if target_status != estados.BORRADOR else estados.BORRADOR
                days_ago = random.randint(5, 90)
                envio_date = now - timedelta(days=days_ago)

                # Form 2A
                Form2ASubmission.objects.create(
                    user=user, concurso=concurso,
                    paso1_data=paso1_data,
                    paso2_data={'representante_nombre': f'{user.primer_nombre} {user.primer_apellido}', 'representante_rut': user.rut_completo or ''},
                    paso3_data={'directorio': [{'cargo': 'Presidente', 'nombre': f'{user.primer_nombre} {user.primer_apellido}'}]},
                    paso4_data={'numero_socios': str(random.randint(10, 200))},
                    paso5_data=paso5_data,
                    paso6_data={'declaracion_jurada': True},
                    estado=form_estado,
                    fecha_envio=envio_date if form_estado == estados.ENVIADA else None,
                )

                # Form 2B
                Form2BSubmission.objects.create(
                    user=user, concurso=concurso,
                    paso1_data={'tipo_proyecto': random.choice(['Deportivo', 'Cultural', 'Social', 'Educativo', 'Ambiental'])},
                    paso2_data={'descripcion_proyecto': f'Descripción del proyecto de {inst}'},
                    paso3_data={'actividades': [{'nombre': 'Actividad Principal', 'descripcion': 'Desc'}]},
                    paso4_data={'cronograma': 'Enero a Junio 2026'},
                    paso5_data={'presupuesto_total': paso5_data['monto_solicitado']},
                    paso6_data={'indicadores': 'Participantes, eventos realizados'},
                    paso7_data={'compromisos': True, 'declaracion': True},
                    estado=form_estado,
                    fecha_envio=envio_date if form_estado == estados.ENVIADA else None,
                )

                # Postulacion
                Postulacion.objects.create(
                    usuario=user, concurso=concurso,
                    estado=target_status,
                    form2a_completado=form_estado == estados.ENVIADA,
                    form2b_completado=form_estado == estados.ENVIADA,
                    form2a_fecha_completado=envio_date if form_estado == estados.ENVIADA else None,
                    form2b_fecha_completado=envio_date if form_estado == estados.ENVIADA else None,
                    fecha_envio=envio_date if target_status != estados.BORRADOR else None,
                    comentarios_admin='Documentación incompleta, favor adjuntar certificados.' if target_status in (estados.NO_ADMISIBLE, estados.REQUIERE_SUBSANACION) else '',
                    fecha_subsanacion=(now - timedelta(days=random.randint(1, 14))) if target_status == estados.REQUIERE_SUBSANACION else None,
                )
                created_count += 1

        # Reconnect signals
        post_save.connect(handle_form2a_submission, sender=Form2ASubmission)
        post_save.connect(handle_form2b_submission, sender=Form2BSubmission)

        self.stdout.write(self.style.SUCCESS(
            f'  {created_count} postulaciones created across {len(concursos)} concursos.'
        ))
        self.stdout.write(self.style.SUCCESS('\n✅ Seed data complete! Analytics dashboard should now be populated.'))
