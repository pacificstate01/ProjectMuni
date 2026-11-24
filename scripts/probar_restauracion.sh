#!/bin/bash
# CP-26: prueba de punta a punta del respaldo y la restauración conjunta.
#   1. crea datos con un documento en MinIO y toma un punto (backup.sh)
#   2. cambia el sistema: otra postulación con su documento, y borra el documento original
#   3. verificar_restauracion.sh contra el punto TIENE que fallar
#   4. restore.sh --si vuelve al punto y verifica (conteos + archivos)
#   5. comprueba que lo creado después del punto ya no existe y que lo borrado volvió
#
# SOLO para el entorno de TEST o el CI: crea datos de prueba y REEMPLAZA la base
# y el bucket. Se niega a correr si la base ya tiene usuarios que no son de prueba.
#   ./scripts/probar_restauracion.sh
set -euo pipefail
cd "$(dirname "$0")/.."

django() { docker compose exec -T backend python manage.py shell -c "$1"; }

REALES=$(django "
from django.contrib.auth import get_user_model
print(get_user_model().objects.exclude(email__endswith='@cp26.test').exclude(email='sistema@sistema.invalid').count())" | tail -n 1)
if [ "$REALES" != "0" ]; then
    echo "La base tiene $REALES usuarios reales: este script es solo para TEST/CI. No se hizo nada."; exit 1
fi

CREAR='
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.utils import timezone
from backend import estados
from backend.maquina_estados import registrar_creacion
from backend.models import Concurso
from subvencion import archivos, datos_ejemplo
from subvencion.models import Form2ASubmission
nombre = NOMBRE
u = get_user_model().objects.create_user(username=nombre, email=f"{nombre}@cp26.test", password="!", rut=nombre)
c = Concurso.objects.create(nombre=f"Concurso {nombre}", descripcion="CP-26", estado="activo",
    fecha_apertura=timezone.now() - timezone.timedelta(days=1), fecha_cierre=timezone.now() + timezone.timedelta(days=9))
p = datos_ejemplo.postulacion(u, c, estados.BORRADOR)
registrar_creacion(p, u)
f = Form2ASubmission.objects.create(postulacion=p)
ruta = default_storage.save(archivos.prefijo("form2a", c.id, u.id) + f"doc1_{f.id}_cp26.pdf", ContentFile(b"%PDF-1.4 CP-26"))
f.paso6_data = {"doc1": ruta}
f.save()
print(ruta)
'
crear() { django "NOMBRE='$1'
$CREAR" | tail -n 1; }

echo "== 1. Datos iniciales y punto de respaldo"
RUTA_A=$(crear cp26a)
echo "documento: $RUTA_A"
./scripts/backup.sh
PUNTO=$(ls -1d backups/puntos/20* | tail -n 1)
echo "punto: $PUNTO"

echo "== 2. Cambios posteriores al punto"
RUTA_B=$(crear cp26b)
django "from django.core.files.storage import default_storage; default_storage.delete('$RUTA_A')"

echo "== 3. La verificación contra el punto debe fallar ahora"
if ./scripts/verificar_restauracion.sh "$PUNTO"; then
    echo "ERROR: la verificación no detectó los cambios."; exit 1
fi

echo "== 4. Restaurar al punto"
./scripts/restore.sh "$PUNTO" --si

echo "== 5. Lo posterior al punto desapareció y lo borrado volvió"
django "
from django.contrib.auth import get_user_model
from django.core.files.storage import default_storage
assert get_user_model().objects.filter(email='cp26a@cp26.test').exists(), 'falta el usuario del punto'
assert not get_user_model().objects.filter(email='cp26b@cp26.test').exists(), 'quedó el usuario posterior'
assert default_storage.exists('$RUTA_A'), 'no volvió el documento del punto'
assert not default_storage.exists('$RUTA_B'), 'quedó el documento posterior'
print('OK')"
echo "✅ CP-26: base y documentos restaurados al mismo punto y verificados."
