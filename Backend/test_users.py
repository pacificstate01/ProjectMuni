import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'BackendMuni.settings')
django.setup()

from users.models import CustomUser

for u in CustomUser.objects.filter(is_inspector=True):
    print(f"RUT: {u.rut_completo}, Email: {u.email}, is_inspector: {u.is_inspector}, PassHash: {u.password[:20]}...")
