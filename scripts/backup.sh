#!/bin/bash
# Respaldo conjunto de la base de datos y de los documentos (MinIO) en un mismo
# punto: backups/puntos/<fecha>/
#   db.sql.gz        pg_dump comprimido
#   minio/           copia del bucket (mc mirror) tomada justo después del dump
#   manifiesto.json  conteos del punto: postulaciones, formularios, historial, objetos
# scripts/restore.sh restaura ambos a ese punto y lo verifica contra el manifiesto.
#
# Programarlo en el VPS, por ejemplo todos los días a las 3:00 con `crontab -e`:
#   0 3 * * * cd /ruta/a/ProjectMuni && ./scripts/backup.sh >> backups/backup.log 2>&1
# Conviene copiar además la carpeta backups/ fuera del VPS (ver scripts/RESPALDOS.md).
#
# Cada punto comparte con el anterior (enlaces duros) los archivos que no
# cambiaron, así que 14 puntos no ocupan 14 veces el bucket. Los archivos
# subidos nunca se sobrescriben (cada subida tiene un nombre nuevo).
#
# No lee el .env: las credenciales ya están dentro de los contenedores, y el
# .env puede tener valores que bash no sabe interpretar (espacios, < >).
set -euo pipefail
cd "$(dirname "$0")/.."

FECHA=$(date +%F_%H%M%S)
DIAS_A_CONSERVAR=14
PUNTOS=backups/puntos
PUNTO="$PUNTOS/$FECHA"
# Se arma en un temporal y solo se renombra si quedó completo: un intento
# fallido nunca pisa ni deja un punto a medias
TEMPORAL="$PUNTOS/.$FECHA.tmp"
ANTERIOR=$(ls -1d "$PUNTOS"/20* 2>/dev/null | tail -n 1 || true)
mkdir -p "$TEMPORAL"

# Aviso opcional (healthchecks.io u otro): BACKUP_PING_URL en el .env.
# Si el respaldo falla, o deja de correr, el servicio manda un correo.
PING_URL=$(grep -E '^BACKUP_PING_URL=' .env 2>/dev/null | cut -d= -f2- | tr -d "\"'\r" || true)
avisar() { [ -z "$PING_URL" ] || curl -fsS -m 10 --retry 3 -o /dev/null "$PING_URL$1" || true; }
al_salir() {
    local codigo=$?
    rm -rf "$TEMPORAL"
    if [ $codigo -eq 0 ]; then avisar ""; else avisar "/fail"; fi
}
trap al_salir EXIT

echo "[$FECHA] 1/3 Respaldando base de datos..."
# pipefail: si pg_dump falla, el script también falla (antes quedaba un .gz vacío)
if ! docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$TEMPORAL/db.sql.gz"; then
    echo "[$FECHA] ERROR: falló pg_dump." >&2
    exit 1
fi
# Un dump válido siempre termina con esta línea
if ! gzip -dc "$TEMPORAL/db.sql.gz" | tail -n 5 | grep -q "PostgreSQL database dump complete"; then
    echo "[$FECHA] ERROR: el respaldo quedó incompleto." >&2
    exit 1
fi

echo "[$FECHA] 2/3 Respaldando documentos (MinIO)..."
# Parte de una copia en enlaces duros del punto anterior: mc solo baja lo nuevo
# o cambiado y --remove quita lo que ya no está en el bucket
if [ -n "$ANTERIOR" ] && [ -d "$ANTERIOR/minio" ]; then
    cp -al "$ANTERIOR/minio" "$TEMPORAL/minio"
else
    mkdir -p "$TEMPORAL/minio"
fi
docker compose --profile backup run --rm --user "$(id -u):$(id -g)" \
    -e DESTINO="$(basename "$TEMPORAL")" backup

# Un archivo reemplazado entre el dump y la copia ya no está en el bucket, pero
# el dump todavía lo cita: se toma del punto anterior para que el punto sea coherente
FALTANTES=0
while read -r ruta; do
    [ -n "$ruta" ] && [ ! -f "$TEMPORAL/minio/$ruta" ] || continue
    if [ -n "$ANTERIOR" ] && [ -f "$ANTERIOR/minio/$ruta" ]; then
        mkdir -p "$(dirname "$TEMPORAL/minio/$ruta")"
        ln "$ANTERIOR/minio/$ruta" "$TEMPORAL/minio/$ruta"
    else
        echo "[$FECHA] AVISO: la base cita $ruta, pero el archivo no está en MinIO." >&2
        FALTANTES=$((FALTANTES + 1))
    fi
done < <(gzip -dc "$TEMPORAL/db.sql.gz" \
    | grep -oE 'uploads/concurso_[0-9]+/form2[ab]_user_[0-9]+/[A-Za-z0-9_-]+\.[A-Za-z0-9]{1,5}' | sort -u)

echo "[$FECHA] 3/3 Escribiendo manifiesto..."
# Filas de una tabla según el propio dump (bloque COPY ... FROM stdin; ... \.)
filas() {
    gzip -dc "$TEMPORAL/db.sql.gz" | awk -v t="public.$1" '
        $1 == "COPY" && $2 == t { dentro = 1; next }
        dentro && $0 == "\\." { print n + 0; listo = 1; exit }
        dentro { n++ }
        END { if (!listo) print 0 }'
}
OBJETOS=$(find "$TEMPORAL/minio/uploads" -type f 2>/dev/null | wc -l | tr -d ' ')
cat > "$TEMPORAL/manifiesto.json" <<EOF
{
  "punto": "$FECHA",
  "conteos": {
    "postulaciones": $(filas backend_postulacion),
    "form2a": $(filas subvencion_form2asubmission),
    "form2b": $(filas subvencion_form2bsubmission),
    "historial": $(filas backend_historialestado),
    "objetos": $OBJETOS
  },
  "referencias_faltantes": $FALTANTES
}
EOF
mv "$TEMPORAL" "$PUNTO"

find "$PUNTOS" -mindepth 1 -maxdepth 1 -type d -name '20*' -mtime +$DIAS_A_CONSERVAR -exec rm -rf {} +
echo "[$FECHA] Respaldo completo: $PUNTO ($(du -sh "$PUNTO" | cut -f1))."
cat "$PUNTO/manifiesto.json"
if [ "$FALTANTES" -gt 0 ]; then
    echo "[$FECHA] ERROR: $FALTANTES archivos citados por la base no están en MinIO (ver avisos)." >&2
    exit 1
fi
