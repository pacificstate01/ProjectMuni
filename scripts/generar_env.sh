#!/bin/bash
# Crea el .env del servidor a partir de .env.example, con secretos aleatorios.
#   ./scripts/generar_env.sh 192.168.1.50          # demo por IP, sin HTTPS
#   ./scripts/generar_env.sh subvenciones.muni.cl   # con dominio
#
# Correrlo ANTES del primer `docker compose up`: Postgres y MinIO guardan sus
# credenciales al crear el volumen y no las vuelven a leer del .env.
# Los secretos son hexadecimales: sin `$`, que Docker Compose interpretaría como variable.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${1:-}"
[ -n "$HOST" ] || { echo "Uso: $0 <IP o dominio del servidor>"; exit 1; }
[ ! -f .env ] || { echo "Ya existe un .env. Bórrelo o renómbrelo si de verdad quiere generar uno nuevo."; exit 1; }

secreto() { openssl rand -hex "$1"; }

sed \
    -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$(secreto 24)|" \
    -e "s|^DJANGO_SECRET_KEY=.*|DJANGO_SECRET_KEY=$(secreto 40)|" \
    -e "s|^MINIO_ACCESS_KEY=.*|MINIO_ACCESS_KEY=muni$(secreto 8)|" \
    -e "s|^MINIO_SECRET_KEY=.*|MINIO_SECRET_KEY=$(secreto 24)|" \
    -e "s|^ALLOWED_HOSTS=.*|ALLOWED_HOSTS=$HOST|" \
    -e "s|^DJANGO_HTTPS=.*|DJANGO_HTTPS=False|" \
    -e "s|^CSRF_TRUSTED_ORIGINS=.*|CSRF_TRUSTED_ORIGINS=http://$HOST|" \
    -e "s|^FRONTEND_URL=.*|FRONTEND_URL=http://$HOST|" \
    -e "s|^CORS_ALLOWED_ORIGINS=.*|CORS_ALLOWED_ORIGINS=http://$HOST|" \
    -e "s|^EMAIL_BACKEND=.*|EMAIL_BACKEND=console|" \
    .env.example > .env
chmod 600 .env

echo "✅ .env creado para http://$HOST (sin HTTPS, correos solo en los logs)."
echo "   Para enviar correos reales: EMAIL_BACKEND=smtp y completar EMAIL_HOST_USER / EMAIL_HOST_PASSWORD"
echo "   (sin eso, los postulantes no reciben comprobantes ni avisos)."
echo "   Con HTTPS: DJANGO_HTTPS=True y cambiar http:// por https:// en CSRF_TRUSTED_ORIGINS, FRONTEND_URL y CORS_ALLOWED_ORIGINS."
