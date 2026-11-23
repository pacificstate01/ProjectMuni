import os
import django
import random
from datetime import timedelta
from django.utils import timezone

# Configure Django settings
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'BackendMuni.settings')
django.setup()

from django.conf import settings
if not settings.DEBUG:
    raise SystemExit('generate_dummy_data.py crea cuentas con contraseñas conocidas: solo se puede usar con DJANGO_DEBUG=True.')

from django.contrib.auth import get_user_model
from backend import estados
from backend.models import Concurso, Postulacion
from subvencion.models import Form2ASubmission, Form2BSubmission

User = get_user_model()

def create_dummy_data():
    print("Iniciando generación de datos ficticios...")
    
    # 1. Ensure Admin and Inspector users exist
    admin_user, _ = User.objects.get_or_create(email='admin@muni.cl', defaults={
        'username': 'admin', 'is_staff': True, 'is_superuser': True, 'primer_nombre': 'Administrador'
    })
    if _: admin_user.set_password('admin123'); admin_user.save()
    
    revisor_user, _ = User.objects.get_or_create(email='revisor@muni.cl', defaults={
        'username': 'revisor', 'is_inspector': True, 'primer_nombre': 'Inspector', 'primer_apellido': 'General'
    })
    if _: revisor_user.set_password('revisor123'); revisor_user.save()

    # Create dummy standard users
    users = []
    for i in range(1, 51):
        user, created = User.objects.get_or_create(email=f'usuario{i}@test.com', defaults={
            'username': f'usuario{i}', 'primer_nombre': f'Usuario', 'primer_apellido': f'{i}', 'rut_completo': f'11222333-{i}'
        })
        if created:
            user.set_password('test1234')
            user.save()
        users.append(user)
        
    print(f"[OK] {len(users)} usuarios creados.")

    # 2. Create Concursos
    concursos_data = [
        ("Fondo Concursable Deportes 2025", "Fondo para fomentar el deporte vecinal", "FONDEPORTE", "ordinario", 'activo'),
        ("Subvención Cultura y Artes 2025", "Apoyo a organizaciones culturales", "FNDR", "extraordinario", 'activo'),
        ("Fondo de Seguridad Ciudadana 2026", "Para alarmas comunitarias y cámaras", "SEGCIUDAD", "ordinario", 'activo'),
        ("Subvención Adulto Mayor 2026", "Viajes y equipamiento para clubes de adulto mayor", "FNDR", "ordinario", 'borrador'),
        ("Fondo Concursable Deportes 2024 (Cerrado)", "Histórico 2024", "FONDEPORTE", "ordinario", 'finalizado'),
    ]
    
    concursos = []
    for nombre, desc, fondo, tipo, estado in concursos_data:
        concurso, _ = Concurso.objects.get_or_create(nombre=nombre, defaults={
            'descripcion': desc,
            'fondo': fondo,
            'tipo': tipo,
            'estado': estado,
            'creado_por': admin_user,
            'fecha_apertura': timezone.now() - timedelta(days=random.randint(10, 100)),
            'fecha_cierre': timezone.now() + timedelta(days=random.randint(10, 60)) if estado != 'finalizado' else timezone.now() - timedelta(days=10)
        })
        concursos.append(concurso)
        
    print(f"[OK] {len(concursos)} concursos creados.")

    # 3. Create Postulaciones and Forms
    estados_posibles = [valor for valor, _ in estados.ESTADOS_POSTULACION]
    instituciones = ["Junta de Vecinos", "Club Deportivo", "Agrupación Folclórica", "Centro de Madres", "Club de Adulto Mayor", "Corporación Cultural"]
    bancos = ["BE", "BC", "SA", "BCI"]
    tipos_cuenta = ["Corriente", "Vista", "RUT", "Ahorro"]

    total_postulaciones = 0
    for concurso in concursos:
        # Generate random number of postulaciones (max len(users))
        num_postulaciones = random.randint(10, len(users))
        
        selected_users = random.sample(users, num_postulaciones)
        
        for user in selected_users:
            # borrador, enviada, en_revision, requiere_subsanacion, admisible, no_admisible
            estado = random.choices(estados_posibles, weights=[15, 20, 15, 10, 30, 10])[0]
            
            # Postulacion dates
            dias_atras = random.randint(1, 100)
            fecha_creacion = timezone.now() - timedelta(days=dias_atras)
            fecha_envio = fecha_creacion + timedelta(days=random.randint(1, 5)) if estado != estados.BORRADOR else None
            
            postulacion, created = Postulacion.objects.get_or_create(
                concurso=concurso,
                usuario=user,
                defaults={
                    'estado': estado,
                    'fecha_creacion': fecha_creacion,
                    'fecha_envio': fecha_envio
                }
            )
            # Update auto_now_add via ORM update hack to force past dates
            Postulacion.objects.filter(id=postulacion.id).update(fecha_creacion=fecha_creacion)
            
            # 4. Generate Associated Forms
            form_type = random.choice(['2A', '2B'])
            
            paso1_data = {
                "institucion": random.choice(instituciones),
                "banco": random.choice(bancos),
                "tipo_cuenta": random.choice(tipos_cuenta),
                "monto_solicitado": random.randint(500000, 5000000)
            }
            
            if form_type == '2A':
                form, _ = Form2ASubmission.objects.get_or_create(
                    user=user,
                    concurso=concurso,
                    defaults={
                        'estado': estado,
                        'paso1_data': paso1_data,
                        'fecha_creacion': fecha_creacion,
                        'fecha_envio': fecha_envio
                    }
                )
                Form2ASubmission.objects.filter(id=form.id).update(fecha_creacion=fecha_creacion)
                postulacion.form2a_completado = (estado != estados.BORRADOR)
            else:
                form, _ = Form2BSubmission.objects.get_or_create(
                    user=user,
                    concurso=concurso,
                    defaults={
                        'estado': estado,
                        'paso1_data': paso1_data,
                        'fecha_creacion': fecha_creacion,
                        'fecha_envio': fecha_envio
                    }
                )
                Form2BSubmission.objects.filter(id=form.id).update(fecha_creacion=fecha_creacion)
                postulacion.form2b_completado = (estado != estados.BORRADOR)
            
            postulacion.save()
            total_postulaciones += 1

    print(f"[OK] {total_postulaciones} postulaciones y formularios ficticios creados exitosamente.")
    print("¡Listo! Ya puedes ver el Panel Analítico lleno de datos.")

if __name__ == '__main__':
    create_dummy_data()
