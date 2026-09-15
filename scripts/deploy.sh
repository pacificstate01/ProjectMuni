#!/bin/bash
set -e

echo "🚀 Iniciando despliegue de ProjectMuni (Docker + MinIO)"

echo "📦 1. Construyendo imágenes de Docker..."
docker compose build

echo "🚢 2. Levantando los contenedores..."
docker compose up -d

echo "⏳ Esperando 5 segundos para que la DB inicialice..."
sleep 5

echo "🛠️ 3. Ejecutando migraciones de base de datos..."
docker compose exec backend python manage.py migrate

echo "✅ Despliegue completado con éxito."
echo "🌍 Frontend disponible en: http://localhost:80"
echo "🔧 Backend disponible en: http://localhost:8000"
echo "🪣 MinIO Console en: http://localhost:9001 (Usa tus credenciales MINIO_*)"
