import os
import django
from django.core.management import call_command

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'BackendMuni.settings')
django.setup()

from users.models import CustomUser
print("Creating superuser admin@gmail.com...")
if not CustomUser.objects.filter(email='admin@gmail.com').exists():
    admin = CustomUser.objects.create_superuser(
        username='admin',
        email='admin@gmail.com',
        password='adminpassword123!'
    )
    admin.primer_nombre = 'Admin'
    admin.save()
    print("Superuser created successfully: admin@gmail.com / adminpassword123!")
else:
    print("Superuser already exists.")
