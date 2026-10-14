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

FECHA=$(date +%F_%H%M%S)
DIAS_A_CONSERVAR=14
ARCHIVO="backups/db/projectmuni_$FECHA.sql.gz"
# Se escribe en un temporal y solo se renombra si es válido: un intento fallido
# nunca pisa ni deja un respaldo a medias
TEMPORAL="$ARCHIVO.tmp"
mkdir -p backups/db

# Aviso opcional (healthchecks.io u otro): BACKUP_PING_URL en el .env.
# Si el respaldo falla, o deja de correr, el servicio manda un correo.
PING_URL=$(grep -E '^BACKUP_PING_URL=' .env 2>/dev/null | cut -d= -f2- | tr -d "\"'\r" || true)
avisar() { [ -z "$PING_URL" ] || curl -fsS -m 10 --retry 3 -o /dev/null "$PING_URL$1" || true; }
al_salir() {
    local codigo=$?
    rm -f "$TEMPORAL"
    if [ $codigo -eq 0 ]; then avisar ""; else avisar "/fail"; fi
}
trap al_salir EXIT

echo "[$FECHA] Respaldando base de datos..."
# pipefail: si pg_dump falla, el script también falla (antes quedaba un .gz vacío)
if ! docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$TEMPORAL"; then
    echo "[$FECHA] ERROR: falló pg_dump." >&2
    exit 1
fi
# Un dump válido siempre termina con esta línea
if ! gzip -dc "$TEMPORAL" | tail -n 5 | grep -q "PostgreSQL database dump complete"; then
    echo "[$FECHA] ERROR: el respaldo quedó incompleto." >&2
    exit 1
fi
mv "$TEMPORAL" "$ARCHIVO"

echo "[$FECHA] Respaldando documentos (MinIO)..."
docker compose --profile backup run --rm backup

find backups/db -name '*.sql.gz' -mtime +$DIAS_A_CONSERVAR -delete
echo "[$FECHA] Respaldo completo ($(du -h "$ARCHIVO" | cut -f1))."
