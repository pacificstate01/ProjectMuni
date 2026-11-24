#!/bin/bash
# Compara el sistema en marcha con un punto de respaldo:
# conteos de postulaciones, formularios (F-2.A / F-2.B), historial y objetos en
# MinIO contra backups/puntos/<punto>/manifiesto.json, y que ningún formulario
# apunte a un archivo inexistente. Termina con error si algo no coincide.
#
#   ./scripts/verificar_restauracion.sh backups/puntos/2026-11-24_030000
#   ./scripts/verificar_restauracion.sh 2026-11-24_030000
#
# restore.sh lo ejecuta al terminar; también sirve por sí solo, por ejemplo
# para el simulacro mensual en el entorno de TEST (ver scripts/RESPALDOS.md).
set -euo pipefail
cd "$(dirname "$0")/.."

PUNTO="${1:-}"
[ -n "$PUNTO" ] || { echo "Uso: $0 <punto de respaldo>"; exit 2; }
[ -d "$PUNTO" ] || PUNTO="backups/puntos/$PUNTO"
[ -f "$PUNTO/manifiesto.json" ] || { echo "No existe $PUNTO/manifiesto.json"; exit 2; }

echo "Verificando contra $PUNTO ..."
docker compose exec -T backend python manage.py verificar_integridad --esperado - < "$PUNTO/manifiesto.json"
