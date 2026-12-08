# ProjectMuni

Sistema web de postulación a subvenciones municipales. Las organizaciones postulan a los concursos completando los formularios F-2.A y F-2.B, y el equipo municipal revisa, pide correcciones y dictamina.

## Contenido

- [Tecnologías](#tecnologías)
- [Cómo funciona](#cómo-funciona)
- [Instalación local](#instalación-local)
- [Instalación con Docker](#instalación-con-docker)
- [Variables de entorno](#variables-de-entorno)
- [Pruebas y CI](#pruebas-y-ci)
- [Despliegue](#despliegue)
- [Respaldos](#respaldos)
- [Comandos útiles](#comandos-útiles)
- [API](#api)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Más documentación](#más-documentación)

## Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Python 3.12, Django 5.2, Django REST Framework, JWT |
| Frontend | React 19, Vite 7, Tailwind CSS 4 |
| Base de datos | PostgreSQL 15 (SQLite opcional en desarrollo) |
| Archivos | MinIO privado (disco local en desarrollo) |
| Servidor | Docker Compose, Gunicorn y nginx |
| CI | GitHub Actions |

## Cómo funciona

### Roles

| Rol | Qué puede hacer |
|---|---|
| Postulante | Crear, editar y enviar sus postulaciones, y corregirlas si se le pide |
| Revisor | Crear y editar concursos, revisar postulaciones, pedir correcciones y dictaminar |
| Inspector Jefe | Lo anterior, más crear revisores, activar o deshabilitar sus cuentas, ver el perfil de cada revisor y la ficha de cada postulante, anular postulaciones, archivar concursos y postulaciones, ver el panel analítico y borrar concursos sin postulaciones. Hay uno solo |
| Superadministrador | Cuenta de respaldo técnico. Es la única que crea, deshabilita o reemplaza al Inspector Jefe |

Los postulantes entran por `/` y el personal municipal por `/admin`, con su correo.

### Estados de una postulación

```mermaid
stateDiagram-v2
    [*] --> borrador
    borrador --> enviada: postulante envía
    enviada --> en_revision: revisor presiona "Iniciar revisión"
    en_revision --> requiere_subsanacion: pide corrección
    requiere_subsanacion --> enviada: postulante reenvía
    requiere_subsanacion --> no_admisible: vencen 15 días
    en_revision --> admisible
    en_revision --> no_admisible
    borrador --> anulada
    enviada --> anulada
```

- Solo `backend/maquina_estados.py` cambia el estado, y cada cambio queda en `HistorialEstado`.
- `admisible`, `no_admisible` y `anulada` son finales. Anular requiere un motivo, solo lo hace el Inspector Jefe y solo desde `borrador` o `enviada`.
- Abrir una postulación `enviada` ("Revisar") no cambia su estado ni muestra sus formularios. El revisor presiona **"Iniciar revisión"** y confirma un aviso: desde ahí corre un **cronómetro** que no se detiene hasta la decisión, siempre visible arriba de la pantalla (también con un formulario abierto, y aunque se recargue la página). Recién entonces se habilitan el F-2.A y el F-2.B. El panel muestra "Continuar revisión" y cuánto tiempo lleva cada revisión.
- **Una revisión, un revisor:** desde ese momento la postulación queda asignada a quien la inició. Los demás revisores la ven "Bloqueada" y la API rechaza sus decisiones (403). El Inspector Jefe y el superadmin nunca quedan bloqueados.
- Si vencen los 15 días de subsanación sin reenvío, el servicio `scheduler` la declara `no_admisible`. Ese caso se muestra en todas las pantallas y en el correo como **"No admisible por plazo vencido"**, una decisión automática del sistema y no de un revisor. La API lo indica con el campo `vencida_por_plazo`.

### Correos al postulante

| Cuándo | Correo | Estado que informa |
|---|---|---|
| Envía la postulación | **Comprobante de envío** | Enviada |
| Reenvía tras una subsanación | **Comprobante de reenvío** | Enviada |
| El revisor pide una subsanación | Campos a corregir (con su nombre en el formulario), motivo y plazo | Requiere subsanación |
| El revisor dictamina | Resultado de admisibilidad | Admisible o No admisible |
| Vencen los 15 días sin reenvío | Resultado automático | No admisible por plazo vencido |
| El Inspector Jefe anula una postulación ya enviada | Motivo de la anulación | Anulada |

- Cada correo dice el nuevo estado (`Estado: ...`) y trae el enlace a la postulación. Va a la cuenta registrada del postulante y, en un mensaje aparte, al correo de la institución del F-2.A.
- El comprobante lleva folio, concurso, institución, proyecto, monto, número de envío, fecha y hora, cantidad de documentos y un **código de verificación**. El código sale de un registro de lo enviado que se guarda en ese momento (`ComprobanteEnvio`). El personal lo comprueba con `python manage.py verificar_comprobante <folio> <código>`. Los documentos de un envío se conservan aunque una subsanación los reemplace.
- **Si el servidor de correo falla, no se pierde nada.** Cada correo se guarda en la base en la misma transacción que el cambio de estado (`NotificacionCorreo`) y se envía después. El cambio queda registrado siempre y la petición nunca espera al servidor de correo. Si el servidor no responde, el correo se reintenta (1, 3, 9, 27… minutos, hasta 24 h entre intentos, 10 intentos: unos 2,8 días). Lo mismo con una cuota diaria agotada (Gmail) o un bloqueo del servidor. Una dirección que no existe o no recibe correo (rechazo 5xx sobre la dirección o el buzón) falla de inmediato, sin afectar al otro destinatario.
- En Docker los envía el `scheduler` cada minuto; sin Docker salen apenas termina la acción. `python manage.py enviar_correos --listar` muestra los pendientes y fallidos, y `--reintentar <id>` los vuelve a enviar. La pantalla del revisor muestra si el correo del dictamen ya salió.

### Reglas principales

- **Concursos:** pasan por `borrador`, `activo`, `finalizado` o `cancelado`. Los dos últimos no se editan ni se reabren. Abren a las 00:00 del día de apertura y cierran a las 23:59 del día de cierre (hora de Chile).
- **Concurso con postulaciones** (aunque sean borradores): no vuelve a borrador, y solo se puede cambiar el estado o extender el cierre. Nombre, descripción, fondo, tipo y apertura quedan fijos.
- **Borradores:** abrir un concurso no crea una postulación. Se guarda al presionar "Siguiente" o "Guardar Borrador". El paso 7 del F-2.B solo se guarda con "Guardar Borrador" o al enviar.
- **Envío:** exige ambos formularios completos, y que el monto del F-2.A (paso 4) coincida con el presupuesto del F-2.B (paso 7).
- **Subsanación:** el revisor marca campos concretos y el postulante solo puede editar esos. Se puede subsanar aunque el concurso esté cerrado, dentro del plazo.
- **Archivos:** hasta 10 MB cada uno, solo PDF, JPG o PNG (se revisa también el contenido). Nunca son públicos: se entregan con enlaces firmados que vencen.
- **Listas cerradas del F-2.A:**
  - banco: solo los bancos que fiscaliza la CMF;
  - entidad que otorga el decreto: lista de entidades chilenas;
  - directiva: siempre Presidente, Tesorero y Secretario.

  No hay opción "Otro". El backend valida estas reglas al enviar.
- **Archivo e Historial:** el Inspector Jefe archiva los concursos `finalizado` o `cancelado` que no tengan postulaciones sin resultado. Junto con el concurso se archivan sus postulaciones. También puede archivar una postulación con resultado final (`admisible`, `no_admisible` o `anulada`). Lo archivado deja la bandeja principal y pasa al Historial, ordenado por año, que se abre con el selector "Vigentes | Historial" dentro de cada sección. El postulante tiene el mismo selector en "Mis Postulaciones". Se puede desarchivar.
- **Inicio de sesión:** hasta 10 intentos por minuto desde una misma IP. Además, tras 5 intentos fallidos con una misma cuenta (RUT o correo), esa cuenta queda bloqueada 15 minutos desde cualquier IP, aunque después se escriba la contraseña correcta. Un ingreso correcto reinicia la cuenta. Un RUT o correo que no existe se bloquea igual, para no revelar qué cuentas hay. Opcionales: `LOGIN_MAX_INTENTOS` y `LOGIN_BLOQUEO_MINUTOS` en `settings.py`.
- **Cuentas de personal:** cada creación, deshabilitación o activación queda registrada (quién, sobre qué cuenta, cuándo) y se consulta en solo lectura en el admin de Django (`/gestion-interna-muni/`, "Registro de cuentas de personal").
- **Revisión medida:** el tiempo de revisión va desde "Iniciar revisión" (`en_revision`) hasta la decisión (admisible, no admisible o subsanación). Al decidir, el revisor ve cuánto tardó.

## Instalación local

Requisitos: Python 3.12, Node.js 20 o superior y Git. No hace falta Docker.

```bash
git clone https://github.com/pacificstate01/ProjectMuni.git
cd ProjectMuni
```

### 1. Backend

Crear `Backend/.env`:

```env
DJANGO_SECRET_KEY=una-clave-solo-para-desarrollo
DJANGO_DEBUG=True
DB_ENGINE=django.db.backends.sqlite3
CORS_ALLOWED_ORIGINS=http://localhost:5173
EMAIL_BACKEND=console
```

Instalar las dependencias. En Windows (PowerShell):

```powershell
cd Backend
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:PYTHONUTF8 = "1"   # necesario para los scripts que imprimen emojis
```

En Linux o macOS:

```bash
cd Backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Preparar la base e iniciar el servidor (el segundo comando crea la tabla de caché y es obligatorio):

```bash
python manage.py migrate
python manage.py createcachetable
python manage.py runserver
```

### 2. Superadministrador e Inspector Jefe

En otra terminal, con el entorno virtual activado y dentro de `Backend`:

```powershell
# Windows
$env:PYTHONUTF8 = "1"; $env:ADMIN_EMAIL = "jefe@ejemplo.cl"; python create_users.py
```

```bash
# Linux o macOS
ADMIN_EMAIL=jefe@ejemplo.cl python create_users.py
```

Crea el superadministrador y muestra una vez su contraseña temporal, que hay que cambiar al primer ingreso. Con esa cuenta se crea desde el panel al Inspector Jefe de la municipalidad (casilla "Es Inspector Jefe"), y él crea a los revisores. Los postulantes se registran en `/registro`.

Para cargar datos de ejemplo (solo desarrollo): `python manage.py seed_test_data`.

Con `EMAIL_BACKEND=console` los correos se imprimen en la terminal de `runserver`. Para verlos en un buzón, ver [Probar los correos](#probar-los-correos).

### 3. Frontend

```bash
cd Frontend/FrontEndMuni
npm ci
npm run dev
```

| Dirección | Qué es |
|---|---|
| http://localhost:5173 | Portal de postulantes |
| http://localhost:5173/admin | Ingreso municipal |
| http://localhost:8000/api/ | API |
| http://localhost:8000/gestion-interna-muni/ | Admin de Django |

Usar `localhost` y no `127.0.0.1` para el frontend: CORS solo acepta el origen configurado.

## Instalación con Docker

Levanta el sistema como en el servidor, con PostgreSQL y MinIO. En Windows, correr los scripts desde Git Bash.

```bash
./scripts/generar_env.sh localhost
docker compose build
docker compose up -d
docker compose exec -e ADMIN_EMAIL=jefe@ejemplo.cl backend python create_users.py
```

El sitio queda en http://localhost. Las migraciones corren solas al iniciar el backend.

| Servicio | Función |
|---|---|
| `frontend` | nginx: sirve React y redirige `/api`. Es el único publicado |
| `backend` | API con Gunicorn |
| `scheduler` | Cada minuto envía los correos en cola y cada hora cierra las subsanaciones vencidas. Tiene salida a internet (SMTP), sin puertos publicados |
| `db` | PostgreSQL, en red interna |
| `minio` | Archivos, en red interna |
| `createbuckets` | Crea el bucket privado y termina |

Para usar Vite contra el backend de Docker, publicarlo en `127.0.0.1:8000`:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

### Probar los correos

[Mailpit](https://mailpit.axllent.org/) es un servidor de correo de prueba: recibe todos los correos y los muestra en un buzón web, sin enviar nada a nadie.

**Sin Docker** (`runserver`):

```bash
docker run -d --name mailpit -p 8025:8025 -p 1025:1025 axllent/mailpit
```

y en `Backend/.env`:

```env
EMAIL_BACKEND=smtp
EMAIL_HOST=localhost
EMAIL_PORT=1025
EMAIL_USE_TLS=False
```

**Con Docker:** Mailpit tiene que estar en la red interna del proyecto (`<carpeta>_interna`, aquí `projectmuni_interna`):

```bash
docker network connect projectmuni_interna mailpit
```

y en el `.env` de la raíz `EMAIL_BACKEND=smtp`, `EMAIL_HOST=mailpit`, `EMAIL_PORT=1025` y `EMAIL_USE_TLS=False`. Después, `docker compose up -d` recrea el backend y el scheduler con esos valores.

El buzón queda en http://localhost:8025. En Docker los correos llegan dentro del minuto, porque los envía el scheduler.

#### Probar cada correo desde la aplicación

Cuentas: un postulante (registrado en `/registro`, o uno de `seed_test_data`, contraseña `TestPass123!`, ingreso con su RUT) y una cuenta de revisión que entra por `/admin` (la de `create_users.py` puede revisar y anular). Cada acción debe dejar **un correo en Mailpit por destinatario**: la cuenta y, si el F-2.A trae otro correo válido, la institución.

| Quién | Dónde | Acción | Correo esperado (asunto) |
|---|---|---|---|
| Postulante | `/postulacionmenu/<concurso>`, con ambos formularios enviados | **ENVIAR POSTULACIÓN AHORA** | Comprobante de envío |
| Revisor | `/admin/revisar-postulacion/<id>` | **Iniciar revisión** | Ninguno |
| Revisor | misma pantalla, revisión iniciada | **Solicitar Subsanación** → **Enviar Solicitud** | Su postulación requiere subsanación |
| Postulante | `/postulacionmenu/<concurso>`, tras corregir | **Volver a Enviar Postulación** | Comprobante de reenvío |
| Revisor | misma pantalla, revisión iniciada | **Declarar admisible** o **Declarar no admisible** (con motivo) | Postulación admisible / no admisible |
| Inspector Jefe | panel o pantalla de revisión, postulación `enviada` | **Anular postulación** (con motivo) | Postulación anulada |
| Sistema | scheduler, cada hora | subsanación de más de 15 días | Postulación no admisible por plazo vencido |

Para el plazo vencido sin esperar 15 días (solo en desarrollo), se retrocede la fecha y se corre el comando:

```bash
docker compose exec backend python manage.py shell -c "from django.utils import timezone; from datetime import timedelta; from backend.models import Postulacion; print(Postulacion.objects.filter(codigo_folio='<FOLIO>').update(fecha_subsanacion=timezone.now() - timedelta(days=16)))"
docker compose exec scheduler python manage.py expire_subsanaciones
```

Otras comprobaciones:

- **Estado del correo:** en la pantalla del revisor, bajo la decisión, dice si el correo salió ("Se envió el correo al postulante el …"), está en cola, falló o se descartó.
- **Código del comprobante:** `docker compose exec backend python manage.py verificar_comprobante <FOLIO> <CÓDIGO>` responde "Comprobante válido."
- **Servidor caído:** `docker stop mailpit`, hacer una acción: responde bien, el estado cambia y el correo queda en cola (`docker compose exec scheduler python manage.py enviar_correos --listar`). Con `docker start mailpit` sale solo en el reintento siguiente (1, 3, 9… minutos), o al momento con `enviar_correos --reintentar <id>`.
- **Enlace del correo:** con la sesión cerrada, abrir el enlace del correo lleva al inicio de sesión y, al entrar, de vuelta a la postulación.

## Variables de entorno

En Docker se usa el `.env` de la raíz; sin Docker, `Backend/.env`. **Nunca se suben a Git.** La plantilla comentada es [`.env.example`](.env.example).

| Variable | Uso |
|---|---|
| `DJANGO_SECRET_KEY` | Obligatoria |
| `DJANGO_DEBUG` | `False` en producción |
| `ALLOWED_HOSTS` | Dominio o IP del sitio |
| `DJANGO_HTTPS` | `True` cuando haya HTTPS |
| `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS` | Orígenes permitidos, con `http://` o `https://` |
| `FRONTEND_URL` | Base de los enlaces de todos los correos |
| `DB_ENGINE`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | Base de datos. Docker fija el motor, el host y el puerto |
| `USE_MINIO`, `MINIO_ENDPOINT` | Los fija Docker. En local, sin definirlas, se usa el disco |
| `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET_NAME` | Acceso a los archivos |
| `EMAIL_BACKEND` | `console` (solo logs) o `smtp`. También acepta la ruta completa de un backend de Django |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | Envío de correos |
| `EMAIL_TIMEOUT` | Segundos de espera por paso con el servidor de correo (10) |
| `CORREO_ENVIO_INMEDIATO` | `True` sin Docker: los correos salen al terminar la acción. Docker lo fija en `False`: los envía el scheduler |
| `CORREO_INTERVALO_SEGUNDOS`, `CORREO_MAX_INTENTOS`, `CORREO_ANTIGUEDAD_MAXIMA_DIAS` | Opcionales: cada cuánto revisa la cola el scheduler (60), intentos ante fallas temporales antes de quedar `fallido` (10) y días que puede esperar un correo que nadie intentó enviar (scheduler detenido, respaldo antiguo) antes de descartarse (5) |
| `VITE_API_URL` | Vacía en producción (mismo dominio). En desarrollo, sin definir usa `http://localhost:8000` |
| `FRONTEND_BIND` | Puerto publicado (por defecto `80:80`) |
| `BACKUP_PING_URL` | Opcional: aviso si falla el respaldo |
| `DEMO_SIMULACIONES` | `False` por defecto. Con `True` se activa `POST /api/demo/vencer-subsanacion/`, que vence una subsanación en el momento para mostrarlo en una demo. **Nunca en producción** |

Los secretos no deben contener `$`, porque Docker Compose lo interpreta. PostgreSQL y MinIO guardan sus credenciales al crear el volumen: cambiarlas después en el `.env` no basta.

## Pruebas y CI

```bash
# Desde Backend
python manage.py test
python manage.py makemigrations --check

# Desde Frontend/FrontEndMuni
npm run lint
npm run build
```

En SQLite se omiten tres pruebas de concurrencia que requieren PostgreSQL (CP-22, CP-25 y CP-31). Si `CORS_ALLOWED_ORIGINS` termina en `/`, Django se niega a correr las pruebas (`corsheaders.E014`).

El CI corre en cada pull request a `main`: pruebas y migraciones en PostgreSQL 15, lint y build del frontend, vulnerabilidades en dependencias, y el stack Docker completo con un simulacro de respaldo y restauración.

## Despliegue

Mergear a `main` **no despliega**: se hace a mano en el servidor.

**Primera vez:**

1. Instalar Docker con Compose y clonar el repositorio.
2. `./scripts/generar_env.sh <dominio o IP>`, y revisar el `.env` (correo y HTTPS).
3. `./scripts/deploy.sh`
4. Crear el superadministrador: `docker compose exec -e ADMIN_EMAIL=<correo> backend python create_users.py`, y con él, desde el panel, al Inspector Jefe.
5. Programar el respaldo diario (ver [Respaldos](#respaldos)).

Para HTTPS, seguir los comentarios de [`nginx.conf`](Frontend/FrontEndMuni/nginx.conf), o usar un proxy del servidor con `FRONTEND_BIND`.

**Actualizaciones:**

```bash
./scripts/backup.sh
git pull
./scripts/deploy.sh
curl -fsS https://<dominio>/api/health/
docker compose exec backend python manage.py verificar_integridad
docker compose exec scheduler python manage.py sendtestemail <un correo de prueba>
```

El último comando confirma que el scheduler llega al servidor de correo.

> **Si el servidor tiene una versión anterior al PR #37:** hay 13 migraciones de datos y una no tiene reversa. Conviene ensayarlas antes sobre una copia de la base y leer la [sección I de CAMBIOS_MODELO.md](docs/CAMBIOS_MODELO.md#i-riesgos-de-hacer-merge-a-main). Además, el `backup.sh` nuevo reemplaza al anterior.

## Respaldos

Cada respaldo guarda la base y los archivos juntos en `backups/puntos/<fecha>/`, durante 14 días.

```bash
./scripts/backup.sh                                # crear
./scripts/restore.sh                               # listar
./scripts/restore.sh backups/puntos/<fecha>        # restaurar (pide confirmación)
./scripts/verificar_restauracion.sh backups/puntos/<fecha>
```

Para el respaldo diario, en `crontab -e`:

```cron
0 3 * * * cd /ruta/a/ProjectMuni && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Copiar `backups/` también fuera del servidor. Detalles en [`scripts/RESPALDOS.md`](scripts/RESPALDOS.md).

## Comandos útiles

Con Docker, anteponer `docker compose exec backend`.

| Comando | Qué hace |
|---|---|
| `python manage.py verificar_integridad` | Compara la base con los archivos. `--purgar` borra los archivos sin referencia: revisar antes el reporte |
| `python manage.py expire_subsanaciones` | Declara no admisibles las subsanaciones vencidas |
| `python manage.py enviar_correos` | Envía los correos en cola. `--listar` muestra los pendientes, fallidos y descartados con su error (`--todos` incluye los enviados, `--folio` filtra). `--reintentar <id>` o `--reintentar-fallidos` los vuelve a enviar |
| `python manage.py verificar_comprobante <folio> [<código>]` | Comprueba el código de un comprobante de envío; sin código, lista los envíos del folio |
| `python manage.py tareas_programadas` | El proceso del scheduler (correos cada minuto, vencimientos cada hora). `--una-vez` corre cada tarea una vez |
| `python manage.py seed_test_data` | Datos de ejemplo, solo para desarrollo. `--clear` borra antes los datos de prueba existentes |
| `docker compose logs -f backend` | Ver los logs |
| `docker compose ps` | Estado de los servicios |

### Problemas frecuentes

| Problema | Solución |
|---|---|
| `No DJANGO_SECRET_KEY set` | Falta `Backend/.env` o la variable |
| `no such table: django_cache` | `python manage.py createcachetable` |
| `UnicodeEncodeError` en Windows | `$env:PYTHONUTF8 = "1"` antes del comando |
| Error de CORS en el navegador | Entrar por el mismo origen de `CORS_ALLOWED_ORIGINS` |
| `DisallowedHost` o error 400 | Agregar el dominio a `ALLOWED_HOSTS` |
| No llegan correos | Con `EMAIL_BACKEND=console` solo se ven en los logs. Si no, `python manage.py enviar_correos --listar` muestra el error de cada correo pendiente o fallido |

## API

La API usa tokens JWT: `Authorization: Bearer <token>`.

| Ruta | Uso |
|---|---|
| `/api/health/` | Estado del servicio |
| `/api/auth/` | Ingreso, registro, perfil, contraseñas e inspectores |
| `/api/auth/register/disponibilidad/` | Mientras se llena el registro: si el correo, RUT o pasaporte ya tienen cuenta (`?email=`, `?rut=&dv=`, `?passport=`; 30 consultas por minuto por IP) |
| `/api/auth/inspectors/{id}/perfil/` y `/postulaciones/` | Perfil de un revisor: estadísticas, tiempos de revisión (promedio, última, más rápida y tendencia), postulaciones que atendió con su tiempo (`?decision=`) y movimientos. Filtros para ambas listas: `?folio=`, `?postulante=`, `?concurso=`, `?anio=`, `?fecha_desde=` y `?fecha_hasta=` (fechas de su acción) |
| `/api/concursos/` | Concursos. `?archivado=true/false`; `POST {id}/archivar/` y `{id}/desarchivar/` |
| `/api/postulaciones/` | Consulta, envío, evaluación, subsanación, anulación e historial. `?archivada=true` devuelve el Historial (con `anio`); `POST {id}/archivar/` y `{id}/desarchivar/` |
| `/api/postulantes/` | Lista y ficha de cada postulante (Inspector Jefe) |
| `/api/subvencion/form2a/` y `form2b/` | Formularios y sus archivos |
| `/api/admin/stats/`, `/api/analytics/` | Estadísticas, analítica por postulante y por revisor (Inspector Jefe), y exportación a CSV y Excel |
| `/api/demo/vencer-subsanacion/` | Solo con `DEMO_SIMULACIONES=True`: vence una subsanación al instante |

Los errores de formulario vuelven por campo: `{"detail": "...", "campos": {"paso1.correo": "..."}}`. Una transición de estado inválida responde 409.

## Estructura del proyecto

```text
Backend/
  BackendMuni/     configuración de Django
  backend/         concursos, postulaciones, estados, historial, estadísticas
  subvencion/      formularios F-2.A y F-2.B, archivos, reglas
    schemas/       esquemas JSON versionados
  users/           usuarios e ingreso
Frontend/FrontEndMuni/src/
  routes/          pantallas (postulante, formularios, administrador)
  components/      componentes compartidos
  constants/       estados, espejo de backend/estados.py
  services/api.js  llamadas a la API
scripts/           despliegue, respaldo y restauración
docs/              documentación técnica
```

Al cambiar estados, actualizar a la vez `Backend/backend/estados.py` y `src/constants/estados.js`.

**Para contribuir:** crear una rama desde `main`, correr las pruebas y abrir un pull request. Si cambian los modelos, incluir las migraciones.

## Más documentación

- [Modelo de datos, transiciones, permisos y riesgos](docs/CAMBIOS_MODELO.md)
- [Esquemas JSON de los formularios](docs/esquemas-json.md)
- [Respaldos y restauración](scripts/RESPALDOS.md)
- [Auditoría inicial del modelo](docs/historial/auditoria-fase0.md) (histórica: describe el estado previo a los ajustes)
