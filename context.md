# Project Context

## 1. Goal
Develop a web platform for managing municipal subsidies ("Subvenciones"), allowing users to apply (Formulario 2A, Formulario 2B) and administrators to manage and evaluate applications. The system is now fully dockerized and ready for production deployment via StingrayLabs workflow.

---

## 2. Current State
- **Frontend**: React 19 (Vite) corriendo en dev mode en `http://localhost:5173`. Build de producción con code-splitting en `/Frontend/FrontEndMuni/dist/`.
- **Backend**: Django 5.2 + Gunicorn corriendo en Docker en `http://localhost:8000`.
- **Base de datos**: PostgreSQL 15 en Docker con volumen persistente.
- **Storage**: MinIO corriendo en Docker en `http://localhost:9000` (Consola admin en `http://localhost:9001`).
- **Modo**: La infraestructura Docker está activa. El Frontend corre en modo dev (`npm run dev`) para desarrollo rápido.
- **Seguridad**: `DJANGO_SECRET_KEY` y `DB_PASSWORD` ahora son valores criptográficamente seguros. `DJANGO_DEBUG=False`.

---

## 3. File Map
- `/docker-compose.yml`: Orquestador principal (db, minio, backend, frontend).
- `/scripts/deploy.sh`: Script de despliegue automatizado (build + up + migrate).
- `/Frontend/Dockerfile`: Multi-stage build (Node → NGINX).
- `/Frontend/nginx.conf`: Configuración NGINX para SPA routing.
- `/Frontend/FrontEndMuni/`: Aplicación principal React/Vite.
  - `/src/routes/`: Vistas principales (Admin, Formulario2A, Formulario2B, MainMenu).
  - `/src/context/`: Estado global (auth, formularios).
- `/Backend/`: Proyecto Django principal.
  - `/Dockerfile`: Imagen Python con Gunicorn.
  - `/BackendMuni/settings.py`: Config principal (incluye lógica MinIO via `USE_MINIO=True`).
  - `/backend/`: Modelos core (`Concurso`, `Postulacion`) y vistas API.
  - `/backend/views.py`: `PostulacionViewSet` — revisores/admin ahora VEN los borradores.
  - `/users/`: Modelo `CustomUser` y autenticación.
  - `/subvencion/`: Modelos de formularios (`Form2ASubmission`, `Form2BSubmission`).
  - `/subvencion/signals.py`: REACTIVADO — crea `Postulacion` borrador automáticamente al guardar Form2A o Form2B.
- `/.env`: Variables de entorno Docker (DB_PASSWORD, MINIO_ACCESS_KEY, etc.). ⚠️ NO COMMITEAR.

---

## 4. Recent Changes (Esta sesión)

### Dockerización Completa
- **`docker-compose.yml`**: Reescrito con 4 servicios (`db`, `minio`, `minio_setup`, `backend`, `frontend`) en red privada `muni_network`.
- **`Backend/Dockerfile`**: Python 3.12-slim + Gunicorn (3 workers).
- **`Frontend/FrontEndMuni/Dockerfile`**: Multi-stage Node+NGINX.
- **`Frontend/FrontEndMuni/nginx.conf`**: Config NGINX para React Router SPA.
- **`scripts/deploy.sh`**: Script de deploy automatizado.
- **`.env`**: Creado con credenciales de prueba (no commitear).

### Integración MinIO
- **`Backend/BackendMuni/settings.py`**: Lógica `USE_MINIO=True` que redirige todo `FileField`/`ImageField` a S3Boto3Storage apuntando a MinIO. Variables: `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET_NAME`.
- **`Backend/requirements.txt`**: Añadido `gunicorn==23.0.0`.

### Fix: Postulación Borrador Automática
- **`subvencion/signals.py`**: Signal REACTIVADO y corregido. Ahora crea una `Postulacion` en estado `borrador` en cuanto el usuario guarda su primer formulario (cualquier estado), no solo al enviar.
- **`backend/views.py`**: Removido `exclude(estado='borrador')`. Los revisores/admin ahora ven todas las postulaciones incluidas las de borradores ("En Progreso").
- **`AdminDashboard.jsx`**: Badge de borrador actualizado a **"✏️ En Progreso"** en color amarillo.

### Hardening de Seguridad (esta sesión)
- **`.env`**: `DJANGO_SECRET_KEY` generada con `secrets.token_urlsafe(50)` (ya no es insecure).
- **`.env`**: `DB_PASSWORD` generada con `secrets.token_urlsafe(32)`.
- **`.env`**: `DJANGO_DEBUG=False` para modo producción.
- **`.env`**: `ALLOWED_HOSTS` incluye comentario para agregar IP/dominio real antes del deploy.

### Code-Splitting Frontend (esta sesión)
- **`Frontend/FrontEndMuni/vite.config.js`**: `manualChunks` con función dinámica que separa:
  - `vendor`: react-dom (194 KB) — muy estable, se cachea bien.
  - `charts`: recharts + d3 (399 KB) — solo se carga cuando el usuario entra a Analytics.
  - `router`: react-router-dom (36 KB).
  - Resultado: `index.js` bajó de 349 KB a **165 KB** (52% menos).

---

## 5. Technical Decisions
- **Arquitectura Docker**: 4 contenedores en red privada `muni_network`. NGINX sirve el frontend, Gunicorn el backend. Solo NGINX expone el puerto 80 al exterior.
- **MinIO como Storage**: `django-storages` + `boto3` con `AWS_S3_ADDRESSING_STYLE = 'path'` para compatibilidad con MinIO.
- **Borradores visibles para revisores**: Cambio deliberado para que el equipo admin pueda ver el estado real de todas las postulaciones en cualquier momento.
- **Signals reactivados**: La señal `post_save` en `subvencion/signals.py` es la que crea la `Postulacion` en borrador. La vista `submit_postulacion` en `backend/views.py` sigue siendo la que la pasa a estado `enviada` y genera el folio.
- **Postgres versión**: Fijado en `postgres:15-alpine` para compatibilidad con el volumen existente.

---

## 6. Cuentas de Prueba (en DB Docker)
| Rol | Email/RUT | Contraseña |
|-----|-----------|-----------|
| Superadmin | `superadmin@muni.cl` | `password123` |
| Revisor | `revisor@muni.cl` | `password123` |
| Postulante | RUT: `11111111-1` | `password123` |

---

## 7. Comandos
```bash
# Levantar todo el stack Docker (producción local)
docker compose up -d

# Ver logs de un servicio
docker compose logs -f backend

# Correr migraciones
docker compose exec backend python manage.py migrate

# Deploy completo (build + up + migrate)
bash ./scripts/deploy.sh

# Frontend dev (para desarrollo rápido con hot-reload)
cd Frontend/FrontEndMuni && npm run dev

# Consola MinIO: http://localhost:9001 (admin / admin12345)
```

---

## 8. Pending Tasks
- [ ] **ANTES DEL DEPLOY REAL**: Agregar IP/dominio del servidor a `ALLOWED_HOSTS` en `.env` y a `CORS_ALLOWED_ORIGINS`.
- [ ] **ANTES DEL DEPLOY REAL**: Si ya hay un volumen Docker en el server de prod con la DB vieja, cambiar password en PostgreSQL antes de recrear el contenedor.
- [ ] Considerar lazy import de `AnalyticsDashboard` en `App.jsx` con `React.lazy()` para reducir aún más el bundle inicial.
