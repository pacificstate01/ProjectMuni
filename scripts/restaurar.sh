#!/bin/bash
# Restaura la base de datos (y opcionalmente los documentos) desde un respaldo
# de scripts/backup.sh.
#
#   ./scripts/restaurar.sh                                   # lista los respaldos
#   ./scripts/restaurar.sh backups/db/projectmuni_X.sql.gz   # solo la base
#   ./scripts/restaurar.sh backups/db/projectmuni_X.sql.gz --con-archivos
#
# --con-archivos copia backups/minio de vuelta al bucket (no borra archivos que
# ya estén en el bucket, solo repone los que faltan o cambiaron).
#
# Antes de borrar nada guarda un respaldo del estado actual, para poder deshacer.
# El sitio queda fuera de servicio mientras dura (backend y scheduler detenidos).
set -euo pipefail
cd "$(dirname "$0")/.."

DUMP="${1:-}"
CON_ARCHIVOS="${2:-}"

if [ -z "$DUMP" ]; then
    echo "Uso: $0 <respaldo.sql.gz> [--con-archivos]"
    echo "Respaldos disponibles (más reciente primero):"
    ls -1t backups/db/*.sql.gz 2>/dev/null | head -n 10 || echo "  (ninguno)"
    exit 1
fi
[ -f "$DUMP" ] || { echo "No existe el archivo $DUMP"; exit 1; }
if [ -n "$CON_ARCHIVOS" ] && [ "$CON_ARCHIVOS" != "--con-archivos" ]; then
    echo "Opción desconocida: $CON_ARCHIVOS"; exit 1
fi
if [ -n "$CON_ARCHIVOS" ] && [ ! -d backups/minio ]; then
    echo "No existe backups/minio: no hay documentos para restaurar."; exit 1
fi

# El respaldo tiene que estar completo antes de tocar nada
if ! gzip -dc "$DUMP" | tail -n 5 | grep -q "PostgreSQL database dump complete"; then
    echo "El respaldo $DUMP está dañado o incompleto. No se restauró nada."; exit 1
fi

echo "Se va a REEMPLAZAR la base de datos actual por: $DUMP"
[ -n "$CON_ARCHIVOS" ] && echo "y se van a reponer los documentos desde backups/minio."
read -r -p "Escriba RESTAURAR para continuar: " RESPUESTA
[ "$RESPUESTA" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }

echo "1/5 Respaldando el estado actual (para poder deshacer)..."
if ! ./scripts/backup.sh; then
    read -r -p "No se pudo respaldar el estado actual (¿la base está dañada?). ¿Continuar igual? [s/N] " SEGUIR
    [ "$SEGUIR" = "s" ] || { echo "Cancelado."; exit 1; }
fi

echo "2/5 Deteniendo backend y scheduler..."
docker compose stop backend scheduler
# Si algo falla de aquí en adelante, el sitio vuelve a levantarse igual
trap 'echo "Levantando backend y scheduler..."; docker compose start backend scheduler >/dev/null' EXIT

echo "3/5 Recreando la base de datos..."
docker compose exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --if-exists --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'

echo "4/5 Cargando el respaldo..."
gzip -dc "$DUMP" | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >/dev/null

if [ -n "$CON_ARCHIVOS" ]; then
    echo "     Reponiendo documentos en MinIO..."
    docker compose --profile restore run --rm restore-files
fi

echo "5/5 Levantando el sitio..."
trap - EXIT
docker compose start backend scheduler
for _ in $(seq 1 30); do
    if [ "$(docker inspect -f '{{.State.Health.Status}}' muni_backend 2>/dev/null)" = "healthy" ]; then
        echo "✅ Restauración completa. El backend responde."
        exit 0
    fi
    sleep 5
done
echo "⚠️  La base se restauró, pero el backend no quedó sano. Revise: docker compose logs backend"
exit 1
