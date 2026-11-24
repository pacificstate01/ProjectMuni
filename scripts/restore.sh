#!/bin/bash
# Restaura la base de datos (pg_dump) y los documentos (MinIO) al MISMO punto de
# respaldo creado por scripts/backup.sh, y verifica el resultado.
#
#   ./scripts/restore.sh                                     # lista los puntos
#   ./scripts/restore.sh backups/puntos/2026-11-24_030000    # restaura (pide confirmación)
#   ./scripts/restore.sh 2026-11-24_030000 --si              # sin preguntar (CI / TEST)
#
# - La base se recrea desde db.sql.gz.
# - El bucket queda IGUAL al punto: se reponen los archivos que falten o
#   cambiaron y se BORRAN los subidos después (mc mirror --remove).
# - Al final compara conteos y archivos con manifiesto.json
#   (scripts/verificar_restauracion.sh) y termina con error si no coinciden.
#
# Antes de tocar nada crea un punto con el estado actual, para poder deshacer
# con este mismo script. El sitio queda fuera de servicio mientras dura
# (backend y scheduler detenidos).
#
# Respaldos antiguos (backups/db/*.sql.gz, sin punto de MinIO): se puede pasar
# el .sql.gz para restaurar solo la base; los documentos no se tocan.
set -euo pipefail
cd "$(dirname "$0")/.."

ORIGEN="${1:-}"
CONFIRMAR="${2:-}"

if [ -z "$ORIGEN" ]; then
    echo "Uso: $0 <punto de respaldo> [--si]"
    echo "Puntos disponibles (más reciente primero):"
    ls -1dr backups/puntos/20* 2>/dev/null | head -n 10 || echo "  (ninguno)"
    exit 1
fi
if [ -n "$CONFIRMAR" ] && [ "$CONFIRMAR" != "--si" ]; then
    echo "Opción desconocida: $CONFIRMAR"; exit 1
fi

if [ -f "$ORIGEN" ] && [[ "$ORIGEN" == *.sql.gz ]]; then
    PUNTO=""
    DUMP="$ORIGEN"
    echo "AVISO: $DUMP es un respaldo antiguo sin punto de MinIO; solo se restaura la base."
else
    PUNTO="$ORIGEN"
    [ -d "$PUNTO" ] || PUNTO="backups/puntos/$ORIGEN"
    DUMP="$PUNTO/db.sql.gz"
    for necesario in "$DUMP" "$PUNTO/manifiesto.json"; do
        [ -f "$necesario" ] || { echo "Falta $necesario: no es un punto de respaldo completo."; exit 1; }
    done
    [ -d "$PUNTO/minio" ] || { echo "Falta $PUNTO/minio: no es un punto de respaldo completo."; exit 1; }
fi

# El respaldo tiene que estar completo antes de tocar nada
if ! gzip -dc "$DUMP" | tail -n 5 | grep -q "PostgreSQL database dump complete"; then
    echo "El respaldo $DUMP está dañado o incompleto. No se restauró nada."; exit 1
fi

echo "Se va a REEMPLAZAR la base de datos actual por: $DUMP"
[ -n "$PUNTO" ] && echo "y el bucket de documentos va a quedar igual a: $PUNTO/minio (se borran los archivos posteriores)."
if [ "$CONFIRMAR" != "--si" ]; then
    read -r -p "Escriba RESTAURAR para continuar: " RESPUESTA
    [ "$RESPUESTA" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }
fi

echo "1/6 Respaldando el estado actual (para poder deshacer)..."
if ! ./scripts/backup.sh; then
    if [ "$CONFIRMAR" = "--si" ]; then
        echo "No se pudo respaldar el estado actual. Cancelado (sin --si se puede continuar igual)."; exit 1
    fi
    read -r -p "No se pudo respaldar el estado actual (¿la base está dañada?). ¿Continuar igual? [s/N] " SEGUIR
    [ "$SEGUIR" = "s" ] || { echo "Cancelado."; exit 1; }
fi

echo "2/6 Deteniendo backend y scheduler..."
docker compose stop backend scheduler
# Si algo falla de aquí en adelante, el sitio vuelve a levantarse igual
trap 'echo "Levantando backend y scheduler..."; docker compose start backend scheduler >/dev/null' EXIT

echo "3/6 Recreando la base de datos..."
docker compose exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --if-exists --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'

echo "4/6 Cargando el respaldo..."
gzip -dc "$DUMP" | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >/dev/null

if [ -n "$PUNTO" ]; then
    echo "5/6 Dejando el bucket igual al punto (mc mirror --remove)..."
    docker compose --profile restore run --rm --user "$(id -u):$(id -g)" \
        -e ORIGEN="$(basename "$PUNTO")" restore-files
else
    echo "5/6 (respaldo antiguo: documentos sin cambios)"
fi

echo "6/6 Levantando el sitio..."
trap - EXIT
docker compose start backend scheduler
SANO=""
for _ in $(seq 1 40); do
    if [ "$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q backend)" 2>/dev/null)" = "healthy" ]; then
        SANO=1; break
    fi
    sleep 5
done
if [ -z "$SANO" ]; then
    echo "⚠️  La base se restauró, pero el backend no quedó sano. Revise: docker compose logs backend"
    exit 1
fi

if [ -n "$PUNTO" ]; then
    ./scripts/verificar_restauracion.sh "$PUNTO"
else
    docker compose exec -T backend python manage.py verificar_integridad
fi
echo "✅ Restauración completa y verificada."
