import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'BackendMuni.settings')
django.setup()

from users.models import CustomUser

def create_users():
    # Admin
    if not CustomUser.objects.filter(email='admin@muni.cl').exists():
        admin = CustomUser.objects.create_superuser(
            username='admin',
            email='admin@muni.cl',
            password='AdminPassword123!'
        )
        admin.is_inspector = True
        admin.can_create_admins = True
        admin.primer_nombre = 'Admin'
        admin.primer_apellido = 'Municipal'
        admin.save()
        print("✅ Administrador creado:")
        print("   Usuario / Email: admin@muni.cl")
        print("   Contraseña: AdminPassword123!")

    # Inspector (Revisor)
    if not CustomUser.objects.filter(email='revisor@muni.cl').exists():
        revisor = CustomUser.objects.create_user(
            username='revisor',
            email='revisor@muni.cl',
            password='RevisorPassword123!'
        )
        revisor.is_inspector = True
        revisor.is_staff = True
        revisor.primer_nombre = 'Juan'
        revisor.primer_apellido = 'Inspector'
        revisor.save()
        print("\n✅ Revisor (Inspector) creado:")
        print("   Usuario / Email: revisor@muni.cl")
        print("   Contraseña: RevisorPassword123!")

if __name__ == '__main__':
    create_users()
