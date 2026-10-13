#!/bin/bash
# Respaldo de la base de datos y de los documentos subidos (MinIO).
# Programarlo en el VPS, por ejemplo todos los días a las 3:00 con `crontab -e`:
#   0 3 * * * cd /ruta/a/ProjectMuni && ./scripts/backup.sh >> backups/backup.log 2>&1
# Conviene copiar además la carpeta backups/ fuera del VPS.
#
# No lee el .env: las credenciales ya están dentro de los contenedores, y el
# .env puede tener valores que bash no sabe interpretar (espacios, < >).
set -euo pipefail
cd "$(dirname "$0")/.."

FECHA=$(date +%F_%H%M)
DIAS_A_CONSERVAR=14
ARCHIVO="backups/db/projectmuni_$FECHA.sql.gz"
mkdir -p backups/db

echo "[$FECHA] Respaldando base de datos..."
# pipefail: si pg_dump falla, el script también falla (antes quedaba un .gz vacío)
if ! docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$ARCHIVO"; then
    rm -f "$ARCHIVO"
    echo "[$FECHA] ERROR: falló pg_dump." >&2
    exit 1
fi
# Un dump válido siempre termina con esta línea
if ! gzip -dc "$ARCHIVO" | tail -n 5 | grep -q "PostgreSQL database dump complete"; then
    echo "[$FECHA] ERROR: el respaldo $ARCHIVO está incompleto." >&2
    exit 1
fi

echo "[$FECHA] Respaldando documentos (MinIO)..."
docker compose --profile backup run --rm backup

find backups/db -name '*.sql.gz' -mtime +$DIAS_A_CONSERVAR -delete
echo "[$FECHA] Respaldo completo ($(du -h "$ARCHIVO" | cut -f1))."
