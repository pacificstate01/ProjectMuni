#!/bin/bash
# Despliegue en el VPS. Requiere un .env completo (ver .env.example).
set -e

echo "🚀 Iniciando despliegue de ProjectMuni"

[ -f .env ] || { echo "Falta el archivo .env (copiar .env.example y completarlo)."; exit 1; }

# Without SMTP the applicants get no email at all (comprobantes, subsanaciones, resultados).
# Read like docker compose does: the last line wins; quotes, spaces, a trailing comment and case don't matter.
backend_correo=$(grep -E '^[[:space:]]*EMAIL_BACKEND[[:space:]]*=' .env | tail -n 1 | cut -d= -f2- \
    | tr -d "\r\"' " | sed 's/#.*//' | tr '[:upper:]' '[:lower:]')
case "$backend_correo" in
    smtp | *.smtp.emailbackend) ;;
    *)
        echo "⚠️  EMAIL_BACKEND no es smtp en el .env: los correos a los postulantes solo quedarán en los logs."
        echo "   Para enviarlos: EMAIL_BACKEND=smtp y los datos EMAIL_* (ver .env.example)."
        ;;
esac

echo "📦 1. Construyendo imágenes..."
docker compose build

echo "🚢 2. Levantando contenedores (las migraciones corren al iniciar el backend)..."
docker compose up -d

echo "✅ Despliegue completado."
echo "🌍 Sitio disponible en el puerto 80 del VPS. Backend, base de datos y MinIO no están expuestos."
echo "✉️  Probar el correo: docker compose exec scheduler python manage.py sendtestemail <su correo>"
