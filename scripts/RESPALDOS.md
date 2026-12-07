# Respaldos y restauración

## Qué se respalda

Cada respaldo es un **punto**: la base de datos y los documentos de MinIO
tomados juntos, para poder volver a los dos al mismo momento.

| Qué | Dónde queda | Retención |
|---|---|---|
| Base de datos (pg_dump comprimido) | `backups/puntos/<fecha>/db.sql.gz` | 14 días |
| Documentos subidos (bucket MinIO, `mc mirror`) | `backups/puntos/<fecha>/minio/` | 14 días |
| Conteos del punto (postulaciones, F-2.A, F-2.B, historial, objetos) | `backups/puntos/<fecha>/manifiesto.json` | 14 días |

`scripts/backup.sh` verifica que el dump esté completo y arma el punto en una
carpeta temporal: si algo falla, termina con error y no deja un punto a medias.
Los archivos que no cambiaron se comparten entre puntos (enlaces duros), así que
14 puntos no ocupan 14 veces el bucket. Si la base cita un documento que ya no
está en MinIO (reemplazado justo entre el dump y la copia), lo toma del punto
anterior; si tampoco está ahí, lo avisa y termina con error.

Los conteos del manifiesto se calculan del propio dump, no de la base en vivo:
describen exactamente lo que se restauraría.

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
./scripts/restore.sh                                     # lista los puntos
./scripts/restore.sh backups/puntos/<fecha>              # pide escribir RESTAURAR
./scripts/restore.sh backups/puntos/<fecha> --si         # sin preguntar (TEST / CI)
./scripts/restore.sh backups/db/projectmuni_<fecha>.sql.gz   # respaldo antiguo: solo la base
```

El script:
1. Revisa que el punto esté completo (dump íntegro, manifiesto y carpeta `minio/`).
2. Crea un punto con el estado actual, para poder deshacer con el mismo script.
3. Detiene backend y scheduler, recrea la base y carga el dump.
4. Deja el bucket **igual** al punto (`mc mirror --overwrite --remove`): repone
   los documentos que falten o cambiaron y borra los subidos después del punto.
5. Levanta el sitio, espera a que `/api/health/` responda y ejecuta
   `scripts/verificar_restauracion.sh`. Termina con error si algo no coincide.

El sitio queda fuera de servicio unos 20 segundos (más con una base grande).

### Correos en cola al restaurar

Los correos a los postulantes viven en la base (tabla `backend_notificacioncorreo`),
así que vuelven con ella. Al levantarse, el scheduler envía los que estaban
pendientes en el punto:

- Un correo que en el punto figuraba pendiente pero que ya se había enviado
  después puede llegar **dos veces**. Lleva el mismo `Message-ID`, así que los
  clientes de correo lo pueden agrupar.
- Los que llevan más de `CORREO_ANTIGUEDAD_MAXIMA_DIAS` (5) días esperando sin
  que nadie los intentara enviar (por ejemplo, pendientes en un punto de hace una
  semana) se **descartan** en vez de enviarse tarde. Si alguno se debe enviar
  igual: `docker compose exec scheduler python manage.py enviar_correos --listar`
  y luego `--reintentar <id>`.

Los comprobantes de envío (`backend_comprobanteenvio`) también vuelven con la base.
Los documentos que citan se conservan en MinIO aunque una subsanación los haya
reemplazado, así que el punto los incluye.

## Verificar

```bash
./scripts/verificar_restauracion.sh backups/puntos/<fecha>
```

Compara la base y el bucket en marcha con el `manifiesto.json` del punto
(postulaciones, F-2.A, F-2.B, historial y objetos en MinIO) y revisa que ningún
formulario apunte a un archivo inexistente:

```
                    actual  respaldo
postulaciones            1         1
form2a                   1         1
form2b                   0         0
historial                1         1
objetos                  1         1
OK: base de datos y archivos coinciden.
```

Por dentro usa `python manage.py verificar_integridad`, que también sirve sin
punto de respaldo: reporta referencias sin archivo (error) y archivos sin
referencia (aviso). `--purgar` borra los archivos sin referencia de más de 24 h
(`--horas N` para cambiarlo).

## Probar la restauración en TEST (simulacro mensual)

Un respaldo que nunca se restauró no es un respaldo. En el servidor de TEST
(nunca en producción):

```bash
./scripts/probar_restauracion.sh
```

Crea datos de prueba con un documento en MinIO, toma un punto, cambia el sistema
(otra postulación y borra el documento), comprueba que la verificación detecta
los cambios, restaura con `restore.sh --si` y confirma que todo volvió al punto.
Se niega a correr si la base tiene usuarios reales. Es el mismo script que corre
el CI en el job "Stack completo".

Para probar un punto real de producción en TEST, copiar la carpeta
`backups/puntos/<fecha>/` al servidor de TEST y ejecutar ahí:

```bash
./scripts/restore.sh backups/puntos/<fecha>
```

La verificación del final confirma que base y documentos quedaron completos y
de acuerdo.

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
