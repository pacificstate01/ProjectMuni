#!/bin/bash
# Respaldo de la base de datos y de los documentos subidos (MinIO).
# Programarlo en el VPS, por ejemplo todos los días a las 3:00 con `crontab -e`:
#   0 3 * * * cd /ruta/a/ProjectMuni && ./scripts/backup.sh >> backups/backup.log 2>&1
# Conviene copiar además la carpeta backups/ fuera del VPS.
set -e
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a

FECHA=$(date +%F_%H%M)
DIAS_A_CONSERVAR=14
mkdir -p backups/db

echo "[$FECHA] Respaldando base de datos..."
docker compose exec -T db pg_dump -U "${DB_USER:-muniarica}" "${DB_NAME:-projectmuni}" | gzip > "backups/db/projectmuni_$FECHA.sql.gz"

echo "[$FECHA] Respaldando documentos (MinIO)..."
docker compose --profile backup run --rm backup

find backups/db -name '*.sql.gz' -mtime +$DIAS_A_CONSERVAR -delete
echo "[$FECHA] Respaldo completo."
