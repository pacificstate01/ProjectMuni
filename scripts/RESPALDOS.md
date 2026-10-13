# Respaldos y restauración

## Qué se respalda

| Qué | Dónde queda | Retención |
|---|---|---|
| Base de datos (pg_dump comprimido) | `backups/db/projectmuni_<fecha>.sql.gz` | 14 días |
| Documentos subidos (bucket MinIO) | `backups/minio/` (espejo) | siempre la última copia |

`scripts/backup.sh` verifica que cada dump esté completo. Si algo falla, termina
con error y no toca los respaldos anteriores.

## Programarlo (una vez, en el servidor)

```bash
crontab -e
# Todos los días a las 3:00
0 3 * * * cd /ruta/a/ProjectMuni && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Opcional: con `BACKUP_PING_URL` en el `.env` (un check gratis de
[healthchecks.io](https://healthchecks.io) con período de 1 día) llega un correo
si el respaldo falla o deja de correr.

## Restaurar

```bash
./scripts/restaurar.sh                                          # lista los respaldos
./scripts/restaurar.sh backups/db/projectmuni_<fecha>.sql.gz    # solo la base
./scripts/restaurar.sh backups/db/projectmuni_<fecha>.sql.gz --con-archivos
```

El script:
1. Revisa que el respaldo esté completo y pide escribir `RESTAURAR`.
2. Respalda el estado actual (para poder deshacer con el mismo script).
3. Detiene backend y scheduler, recrea la base y carga el respaldo.
4. Con `--con-archivos`, repone en MinIO los documentos que falten o hayan cambiado.
5. Levanta el sitio y espera a que `/api/health/` responda.

El sitio queda fuera de servicio unos 20 segundos (más con una base grande).

## Probar que los respaldos sirven

Un respaldo que nunca se restauró no es un respaldo. Una vez al mes, restaurar el
último dump en un Postgres desechable, sin tocar producción:

```bash
docker run -d --rm --name simulacro -e POSTGRES_PASSWORD=x -e POSTGRES_USER=muniarica -e POSTGRES_DB=projectmuni postgres:15-alpine
sleep 10
gzip -dc "$(ls -t backups/db/*.sql.gz | head -1)" | docker exec -i simulacro psql -v ON_ERROR_STOP=1 -q -U muniarica -d projectmuni
docker exec simulacro psql -U muniarica -d projectmuni -c "SELECT count(*) FROM backend_postulacion"
docker stop simulacro
```

## Copia fuera del servidor (pendiente para producción)

Hoy los respaldos quedan en el mismo disco que los datos: si se pierde el
servidor, se pierden ambos. Para producción, copiar `backups/` a otro lugar
después de cada respaldo, por ejemplo con [rclone](https://rclone.org) hacia
Google Drive, OneDrive o un bucket S3 de la municipalidad:

```bash
rclone config                       # una vez: crear el destino "remoto"
# en el crontab, después del respaldo:
30 3 * * * rclone sync /ruta/a/ProjectMuni/backups remoto:projectmuni-backups >> /ruta/a/ProjectMuni/backups/rclone.log 2>&1
```

Los respaldos contienen datos personales (RUT, correos): el destino debe ser
privado y, si es un servicio externo, conviene cifrarlo (`rclone` tiene el tipo
de remoto `crypt` para eso).
