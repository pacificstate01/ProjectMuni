#!/bin/bash
# Despliegue en el VPS. Requiere un .env completo (ver .env.example).
set -e

echo "🚀 Iniciando despliegue de ProjectMuni"

[ -f .env ] || { echo "Falta el archivo .env (copiar .env.example y completarlo)."; exit 1; }

echo "📦 1. Construyendo imágenes..."
docker compose build

echo "🚢 2. Levantando contenedores (las migraciones corren al iniciar el backend)..."
docker compose up -d

echo "✅ Despliegue completado."
echo "🌍 Sitio disponible en el puerto 80 del VPS. Backend, base de datos y MinIO no están expuestos."
