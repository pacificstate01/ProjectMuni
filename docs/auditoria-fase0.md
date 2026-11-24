# Auditoría Fase 0 — Ajustes al modelo de datos

- **Fecha:** 2026-11-23
- **Rama:** `feature/ajustes-modelo-datos` (creada desde `main` @ `a79857c`)
- **Tag de respaldo:** `pre-ajustes-modelo` → `a79857c` (solo local, no publicado)
- **Alcance:** solo lectura. En esta fase no se modificó código de la aplicación.

---

## 0. Diferencias con lo solicitado (leer primero)

| Se pidió | Realidad | Qué se hizo |
|---|---|---|
| `pg_dump` de la BD local | La BD local es **SQLite** (`Backend/.env`: `DB_ENGINE=django.db.backends.sqlite3`); `pg_dump` no está instalado y Docker no está corriendo. PostgreSQL solo se usa en Docker/CI/producción. | Se respaldó con la API `backup` de SQLite → `backups/pre-ajustes.sqlite3.gz` (`integrity_check = ok`), más un `dumpdata` UTF-8 → `backups/pre-ajustes.json.gz` (481 objetos). `backups/` está en `.gitignore`. |
| Probar las migraciones "en una BD de prueba" | El test runner de Django crea una BD SQLite temporal. **El CI usa PostgreSQL 15**, que es más estricto (tipos, `ALTER`, `UNIQUE` con `NULL`). | Recomendación: en cada fase, además del test local con SQLite, aplicar las migraciones sobre una **copia** de `db.sqlite3` y confirmar el CI (PostgreSQL) antes de dar la fase por cerrada. |

**Línea base en `main` (`a79857c`):** `python manage.py test` → **46 tests, OK** (SQLite). `makemigrations --check` → *No changes detected*. El CI de ese mismo commit pasó en PostgreSQL.

**Datos locales al momento del respaldo:** 55 usuarios, 5 concursos, 190 postulaciones, 124 Form2A, 107 Form2B, 0 documentos adjuntos.

---

## 1. Hallazgos críticos (afectan el diseño de las fases siguientes)

1. **Los signals de `subvencion/signals.py` NO están conectados.** `SubvencionConfig` no tiene `ready()` y nadie importa el módulo en ejecución; `post_save.has_listeners(Form2ASubmission)` → `False`. Solo `seed_test_data.py` lo importa (para desconectarlo). Consecuencia: **la `Postulacion` no se crea al guardar un formulario**; se crea únicamente en `submit_postulacion`. Las postulaciones `borrador` que existen vienen de los scripts de datos de prueba. (`context.md` dice que el signal está "reactivado": es incorrecto).
2. **El estado está duplicado** en `Postulacion` y en cada formulario. Hoy hay **30 formularios cuyo estado difiere del de su postulación**, y el frontend del postulante (`ListaPostulaciones.jsx`) *deduce* el estado global a partir de los estados de los formularios (ver 3.4).
3. **`evaluado_por`, `fecha_evaluacion` y `comentarios_evaluacion` de Form2A/Form2B nunca se escriben.** Solo se declaran y se exponen como solo lectura (vía `fields='__all__'`). En los datos: 0 filas con valor. Toda la auditoría de evaluación vive en `Postulacion`.
4. **El formato del folio no coincide con su documentación.** El comentario y el docstring dicen `{PO|PE}{YY}{NNNN}`, pero el código genera `{PO|PE}{YY}{MM}{NNN+}` (con mes y mínimo 3 dígitos), p. ej. `PO2611001`. El correlativo se reinicia **cada mes**, no cada año. Solo 1 de 190 postulaciones locales tiene folio.
5. **`concurso` es `null=True` en Form2A/Form2B**, y `unique_together(user, concurso)` no impide duplicados cuando `concurso IS NULL` (en PostgreSQL y SQLite, `NULL` ≠ `NULL`). En los datos actuales hay 0 filas con `concurso` nulo, así que se puede pasar a `NOT NULL` sin pérdida.
6. **No existe un vínculo FK entre formulario y postulación.** Se relacionan implícitamente por `(user, concurso)` ↔ `(usuario, concurso)` en 10+ lugares (sección 4). Hay 66 postulaciones sin Form2A y 83 sin Form2B, y ningún formulario sin postulación.
7. **El frontend usa estados que el backend no define:** `'adjudicada'` (`RevisarPostulacion.jsx`, `ListaPostulaciones.jsx`) y `'en_proceso'` (`ListaPostulaciones.jsx:751`).
8. **`concursos_disponibles`** excluye los concursos donde el usuario tiene una postulación en cualquier estado excepto `subsanacion`, incluido `borrador`. Hoy esto casi no ocurre porque los borradores no se crean (punto 1), pero cambiará si se crea la postulación al iniciar el formulario.

---

## 2. a) Modelos actuales

### 2.1 `users.CustomUser` (tabla `custom_user`, hereda de `AbstractUser`)

| Campo | Tipo | Restricciones |
|---|---|---|
| *(heredados)* `username`, `password`, `first_name`, `last_name`, `is_staff`, `is_active`, `is_superuser`, `last_login`, `date_joined`, `groups`, `user_permissions` | — | `username` UNIQUE |
| `identification_type` | Char(20) | choices `rut`/`passport`, default `rut` |
| `rut` | Char(20) | null/blank |
| `rut_verificador` | Char(1) | null/blank |
| `rut_completo` | Char(20) | null/blank, **UNIQUE** |
| `passport` | Char(50) | null/blank |
| `person_type` | Char(20) | choices `natural`/`juridica`, default `natural` |
| `primer_nombre`, `segundo_nombre`, `primer_apellido`, `segundo_apellido` | Char(100) | null/blank |
| `razon_social` | Char(255) | null/blank |
| `email` | Email | **UNIQUE** |
| `is_inspector` | Bool | default False |
| `can_create_admins` | Bool | default False |
| `must_change_password` | Bool | default False |
| `created_by` | FK self | SET_NULL, null (índice) |

Propiedad: `is_admin_user` (`is_superuser or is_inspector`). No hay campo de teléfono en el usuario (se renombró en la migración `users.0002`).
Dato sucio local: el usuario id 53 tiene `username='superadmin@muni.cl'` y `email='superadmin123'` (contraseña no utilizable).

### 2.2 `backend.Concurso` (tabla `backend_concurso`)

| Campo | Tipo | Restricciones |
|---|---|---|
| `nombre` | Char(200) | |
| `descripcion` | Text | |
| `fondo` | Char(100) | blank, default `""` |
| `tipo` | Char(20) | `ordinario`/`extraordinario`, default `ordinario` |
| `fecha_apertura`, `fecha_cierre` | DateTime | default `now` |
| `estado` | Char(20) | `borrador`/`activo`/`finalizado`/`cancelado`, default `borrador` |
| `creado_por` | FK User | SET_NULL, null (índice) |
| `fecha_creacion` / `fecha_actualizacion` | DateTime | auto_now_add / auto_now |

`Meta.ordering = ['-fecha_creacion']`. `clean()` valida cierre > apertura. Propiedades: `activo`, `recibe_postulaciones` (activo y dentro de fechas) y `total_postulaciones`.
⚠ `'borrador'` también es un estado de **Concurso**: al reemplazar estados de postulación hay que distinguirlos.

### 2.3 `backend.Postulacion` (tabla `backend_postulacion`)

| Campo | Tipo | Restricciones |
|---|---|---|
| `concurso` | FK Concurso | CASCADE, `related_name='postulaciones'` (índice) |
| `usuario` | FK User | CASCADE, `related_name='postulaciones'` (índice) |
| `estado` | Char(20) | `borrador`/`enviada`/`revisando`/`aprobada`/`rechazada`/`subsanacion`, default `borrador` |
| `codigo_folio` | Char(20) | null/blank, **UNIQUE** |
| `form2a_completado`, `form2b_completado` | Bool | default False |
| `form2a_fecha_completado`, `form2b_fecha_completado` | DateTime | null |
| `comentarios_admin` | Text | blank, default `''` |
| `observaciones_campos` | JSON | default `{}` — `{form2a: {pasoN: {campo: {motivo, valor_anterior}}}, form2b: …}` |
| `fecha_creacion` / `fecha_actualizacion` | DateTime | auto |
| `fecha_envio` | DateTime | null |
| `fecha_subsanacion` | DateTime | null |
| `evaluado_por` | FK User | SET_NULL, null, `related_name='postulaciones_evaluadas'` (índice) |
| `fecha_evaluacion` | DateTime | null |

`Meta`: `ordering=['-fecha_creacion']`, **`unique_together=['concurso','usuario']`**. Constante `DIAS_LIMITE_SUBSANACION = 15`. Métodos/propiedades: `generate_folio()`, `completa`, `puede_enviar`, `enviar()` (código muerto: no se usa en las vistas), `fecha_limite_subsanacion`, `dias_restantes_subsanacion`, `subsanacion_expirada`.

### 2.4 `subvencion.Form2ASubmission` / `Form2BSubmission`

Ambos tienen la misma estructura salvo los pasos:

| Campo | Tipo | Restricciones |
|---|---|---|
| `id` | AutoField (explícito; la app declara `BigAutoField` por defecto) | PK |
| `user` | FK User | CASCADE (índice) |
| `concurso` | FK Concurso | CASCADE, **null/blank**, `related_name='form2a_submissions'` / `'form2b_submissions'` (índice) |
| `paso1_data` … `paso6_data` (2A) / `paso1_data` … `paso7_data` (2B) | JSON | default `{}` |
| `estado` | Char(20) | mismos 6 valores que Postulacion, default `borrador` |
| `fecha_creacion` / `fecha_actualizacion` | DateTime | auto |
| `fecha_envio` | DateTime | null |
| `comentarios_evaluacion` | Text | blank — **sin uso** |
| `evaluado_por` | FK User | SET_NULL, null (índice) — **sin uso** |
| `fecha_evaluacion` | DateTime | null — **sin uso** |

`Meta`: **`unique_together=['user','concurso']`**, `ordering=['-fecha_creacion']`.

### 2.5 `subvencion.DocumentoAdjunto`

`postulacion` (FK Postulacion, CASCADE, `related_name='documentos'`, índice), `archivo` (FileField `documentos_postulacion/%Y/%m/`), `nombre_campo` (Char 100), `fecha_subida` (auto), `tamano_bytes` (BigInt, null). `ordering=['-fecha_subida']`. **0 filas**: los archivos reales se guardan como rutas dentro de los JSON `pasoN_data` (ver `subvencion/archivos.py` y `_handle_files`).

### 2.6 Índices y restricciones reales en la BD (introspección)

| Tabla | UNIQUE | Índices |
|---|---|---|
| `custom_user` | `username`, `email`, `rut_completo` | `created_by_id` |
| `backend_concurso` | — | `creado_por_id` |
| `backend_postulacion` | `codigo_folio`, `(concurso_id, usuario_id)` | `evaluado_por_id`, `usuario_id`, `concurso_id` |
| `subvencion_form2asubmission` | `(user_id, concurso_id)` | `concurso_id`, `user_id`, `evaluado_por_id` |
| `subvencion_form2bsubmission` | `(user_id, concurso_id)` | `concurso_id`, `user_id`, `evaluado_por_id` |
| `subvencion_documentoadjunto` | — | `postulacion_id` |

No hay índices sobre `estado` ni `fecha_creacion` en ninguna tabla, aunque se filtra y agrupa mucho por ellos (analytics, dashboards). No hay `CheckConstraint`.

### 2.7 Distribución de estados en los datos locales

| | borrador | enviada | revisando | aprobada | rechazada | subsanacion |
|---|---|---|---|---|---|---|
| Postulacion (190) | 29 | 38 | 41 | 54 | 18 | 10 |
| Form2A (124) | 19 | 20 | 26 | 41 | 7 | 11 |
| Form2B (107) | 17 | 23 | 22 | 26 | 15 | 4 |
| Concurso (5) | — | — | — | — | — | — (activo 4, finalizado 1) |

---

## 3. b) Uso de los valores de estado

Valores: `borrador`, `enviada`, `revisando`, `aprobada`, `rechazada`, `subsanacion` (+ `adjudicada` y `en_proceso`, solo en el frontend).

### 3.1 Modelos
- `backend/models.py`: `Postulacion.ESTADOS_POSTULACION`, default `borrador`; `puede_enviar` (`== 'borrador'`), `enviar()` (→ `enviada`), `fecha_limite_subsanacion` y `subsanacion_expirada` (`== 'subsanacion'`). `Concurso.ESTADOS` usa `borrador`/`activo`/`finalizado`/`cancelado`.
- `subvencion/models.py`: `Form2ASubmission.ESTADOS`, `Form2BSubmission.ESTADOS` (mismos 6), default `borrador`.

### 3.2 Máquina de estados (vistas) — `backend/views.py`
| Acción | Origen permitido | Destino | Línea aprox. |
|---|---|---|---|
| `submit_postulacion` (envío / reenvío) | sin postulación, `borrador`, `subsanacion` | `enviada` (postulación **y** ambos formularios) | 133–183, reglas en `_error_envio` 316–336 |
| `evaluate` → `iniciar_revision` | `enviada` | `revisando` (postulación **y** formularios) | 197–235 |
| `evaluate` → `aprobar` | `enviada`, `revisando` | `aprobada` (ídem) | |
| `evaluate` → `rechazar` | `enviada`, `revisando` | `rechazada` (ídem) | |
| `solicitar-correccion` | `enviada`, `revisando` | postulación `subsanacion`; **solo los formularios desbloqueados** → `subsanacion` | 238–291 |
| `expire_subsanaciones` (comando) | `subsanacion` vencida (>15 días) | `rechazada` (postulación y formularios) | ver 3.6 |

Otros usos en `backend/views.py`: `check_readiness` (`already_postulated` = estado ∉ {borrador, subsanacion}), `_error_envio` (formularios en {borrador, subsanacion} impiden enviar), `concursos_disponibles` (`exclude(estado='subsanacion')`; Concurso `estado='activo'`), `admin_stats` (`pendientes = estado='enviada'`), `ConcursoViewSet.get_queryset` (postulantes solo ven concursos `activo`), `filterset_fields=['estado', …]` en ambos viewsets.

### 3.3 Serializers / permisos
- `subvencion/serializers.py`:
  - `_validar_periodo` (l. 81–83): un formulario en `subsanacion` solo se edita si la postulación también está en `subsanacion` y dentro de plazo.
  - `create()` upsert (l. 147): rechaza modificar formularios fuera de {borrador, subsanacion}.
  - `validate()` 2A/2B (l. 184–191, 258–265): el postulante solo puede fijar `borrador` o `enviada`; con `enviada` corren las reglas de negocio.
  - Chequeo cruzado de montos (l. 228): mira si el F-2.B está fuera de {borrador, subsanacion}.
- `subvencion/views.py` `BaseFormViewSet.check_object_permissions` (l. 83): solo el dueño edita, y solo en {borrador, subsanacion}; `_save` (l. 100): fija `fecha_envio` al pasar a `enviada`.
- `subvencion/subsanacion.py` (l. 50–53): las restricciones por campo solo aplican si la postulación está en `subsanacion`.
- `backend/serializers.py`: `estado` es de solo lectura en `PostulacionSerializer`; `puede_enviar` depende de `borrador`.
- `backend/admin.py` / `subvencion/admin.py`: `list_display` y `list_filter` por `estado`.

### 3.4 Notificaciones
- `backend/notificaciones.py` `resultado()` (l. 85): asunto "aprobada" si `estado == 'aprobada'`, si no "rechazada" (cualquier otro estado se informaría como rechazo). Las demás funciones (`comprobante_envio`, `subsanacion_solicitada`) no leen el estado.

### 3.5 Reportes / analytics — `backend/analytics.py`
- `_filter_postulaciones` (l. 63–79): filtro genérico `?estados=a,b` sobre `estado__in` (también se aplica a los formularios).
- KPIs (l. 95–127): conteos por cada estado; tiempo medio de revisión sobre `estado__in=['aprobada','rechazada']`.
- Por concurso (l. 167–187): `Count(filter=Q(estado=…))` para los 6 estados.
- Distribución (l. 203–221): `label_map` con los 6 estados.
- Formularios (l. 282–334): `estado__in=['enviada','aprobada','rechazada','subsanacion']` (excluye `revisando`, posible bug) y conteos de borradores, enviadas y subsanaciones por formulario.

### 3.6 Comando `expire_subsanaciones`
`backend/management/commands/expire_subsanaciones.py`: filtra `estado='subsanacion'` con `fecha_subsanacion <= now-15d`; pone `rechazada` y agrega texto a `comentarios_admin`; hace `update(estado='rechazada')` en ambos formularios por `(user, concurso)`; llama a `notificaciones.resultado()`.

### 3.7 Scripts de datos
`backend/management/commands/seed_test_data.py` (16 usos; desconecta signals, crea formularios y postulaciones con estados aleatorios) y `Backend/generate_dummy_data.py` (5 usos, `get_or_create` de formularios).

### 3.8 Tests
- `backend/tests.py` (35 usos): transiciones (`ReglasDeNegocioTestCase`), subsanación por campo, permisos, notificaciones, comando de vencimiento, rechazo, montos.
- `subvencion/tests.py` (5 usos): permisos de formularios en `borrador` y envío del F-2.B.

### 3.9 Frontend (React)
| Archivo | Uso |
|---|---|
| `routes/MainMenu/ListaPostulaciones.jsx` (44) | **Calcula el estado global del postulante a partir de los estados de los formularios** (l. 230–320): subsanación > aprobada/adjudicada > rechazada > enviada > borrador. Usa `adjudicada` y `en_proceso`. Bloqueo de edición (l. 398), badges (l. 599–639, 749–822), contadores (l. 861–870). |
| `routes/MainMenu/PostularMainPage.jsx` (20) | `hasDraft`/`hasEnviada` por formulario (l. 80–87), bloqueo global vs. formulario en `subsanacion` (l. 153–161), estilos por estado (l. 168–173), reenvío (l. 99, 226–241, 373). |
| `routes/Administrador/RevisarPostulacion.jsx` (15) | Al abrir una postulación `enviada` llama a `iniciar_revision` (l. 135–138); `enRevision` = {enviada, revisando}; vista final para {aprobada, adjudicada, rechazada}; vista de `subsanacion`. |
| `routes/Administrador/AdminDashboard.jsx` (8) | Tarjetas de filtro por estado de postulación (l. 497–503) y por estado de concurso (`borrador`/`activo`/`finalizado`). |
| `routes/Administrador/AnalyticsDashboard.jsx` (9) | `STATUS_COLORS` y opciones de filtro con los 6 estados; barras por estado. |
| `routes/Administrador/EditConcurso.jsx` (5) | Estado **de concurso** `borrador`. |
| `routes/Formulario2A/Form2ALayout.jsx`, `Formulario2B/Form2BLayout.jsx` (3 c/u) | Cargan el borrador solo si el formulario está en {borrador, subsanacion}; envían `estado: 'borrador'`/`'enviada'`. |
| `services/api.js` (5) | `submitForm2A/2B` (`enviada`), `saveForm2A/2BDraft` (`borrador`), `patch` de Form2B a `enviada` (l. 249). |

---

## 4. c) Uso de Form2A/Form2B por `(user, concurso)` y campos de evaluación

### 4.1 Búsquedas por `(user, concurso)`
| Lugar | Qué hace |
|---|---|
| `backend/views.py` `PostulacionViewSet.get_queryset` (l. 85–98) | `Subquery` → `_form2a_id` / `_form2b_id` por `OuterRef('usuario')`/`OuterRef('concurso')`, `order_by('-id')[:1]` |
| `backend/views.py` `check_readiness` (l. 117–118) | `.filter(user, concurso_id).first()` |
| `backend/views.py` `submit_postulacion` (l. 147–148) | `select_for_update().filter(user, concurso)`; **escribe** `estado='enviada'` y `fecha_envio` |
| `backend/views.py` `evaluar_postulacion` (l. 216–230) | **escribe** `estado` = destino en ambos formularios |
| `backend/views.py` `solicitar_correccion` (l. 250–283) | lee ambos; **escribe** `estado='subsanacion'` en los desbloqueados |
| `backend/views.py` `_error_envio` | lee `estado`, `paso4_data` y `paso7_data` |
| `backend/serializers.py` `get_form2a_id`/`get_form2b_id` (l. 112–135) | respaldo sin anotación, por `(usuario, concurso)` |
| `backend/notificaciones.py` `_destinatarios` (l. 24) | Form2A por `(usuario, concurso)` → `paso1_data.correo` |
| `backend/management/commands/expire_subsanaciones.py` (l. 40) | `update(estado='rechazada')` por `(user, concurso)` |
| `subvencion/serializers.py` `create()` upsert (l. 140) | `form_model.objects.filter(user, concurso)` → actualiza si está en {borrador, subsanacion} |
| `subvencion/serializers.py` `_form_hermano` (l. ~305–316) | el otro formulario por `(user, concurso)` para cruzar montos |
| `subvencion/serializers.py` `_validar_periodo` (l. 80–83) | Postulacion por `(usuario_id, concurso_id)` del formulario |
| `subvencion/subsanacion.py` `get_campos_observados` (l. ~45–55) | Postulacion por `(usuario, concurso)` del formulario |
| `subvencion/views.py` `BaseFormViewSet.get_queryset` (l. 65–75) | por `user` (si no es revisor) y `?concurso=` |
| `backend/analytics.py` (l. 282–334) | consultas agregadas sobre formularios (no por par) |
| `subvencion/signals.py` | `get_or_create` Postulacion por `(concurso, usuario)` — **inactivo** |

### 4.2 Escrituras del campo `estado` de los formularios
`submit_postulacion` (→ `enviada`), `evaluar_postulacion` (→ `revisando`/`aprobada`/`rechazada`), `solicitar_correccion` (→ `subsanacion`), `expire_subsanaciones` (→ `rechazada`), el postulante vía serializer (`borrador`/`enviada`), y scripts de seed.

### 4.3 `evaluado_por` / `fecha_evaluacion` / `comentarios_evaluacion` en los formularios
- **Lectura:** solo en `read_only_fields` de `Form2ASubmissionSerializer` y `Form2BSubmissionSerializer` (se envían al frontend por `fields='__all__'`).
- **Escritura:** ninguna.
- **Frontend:** ningún uso.
- **Datos:** 0 filas con valor en ambos modelos.
- ⇒ Se pueden eliminar con una migración sin pérdida de datos (conviene quitarlos antes de los `read_only_fields`).
- Sí se usan **en `Postulacion`**: `evaluate` (aprobar/rechazar) y `solicitar_correccion` escriben `evaluado_por` y `fecha_evaluacion`; `PostulacionSerializer` los expone; los tests los verifican.

---

## 5. d) Creación de la Postulación, folio y uso de campos JSON

### 5.1 Dónde se crea la Postulación
- **Único camino activo:** `PostulacionViewSet.submit_postulacion` (`POST /api/postulaciones/submit_postulacion/`, `backend/views.py` ~l. 133):
  1. `transaction.atomic()` con `select_for_update` sobre Form2A, Form2B y la Postulacion existente.
  2. `_error_envio`: estado previo (∅/borrador/subsanacion), plazo de subsanación o `concurso.recibe_postulaciones`, ambos formularios existentes y no en {borrador, subsanacion}, y coincidencia de montos F-2.A/F-2.B.
  3. Si no existe, `Postulacion(usuario, concurso)`; pone `estado='enviada'`, `fecha_envio`, `form2a/2b_completado=True` y las fechas de completado.
  4. `_guardar_con_folio()` asigna el folio solo si no lo tiene (en un reenvío tras subsanación se conserva).
  5. Bloquea los formularios (`estado='enviada'`) y envía `notificaciones.comprobante_envio` (en `on_commit`).
- **Caminos inactivos o de prueba:** `subvencion/signals.py` (no conectado), `Postulacion.enviar()` (sin uso), `seed_test_data.py`, `generate_dummy_data.py`.
- `PostulacionViewSet` es `ReadOnlyModelViewSet`: no hay create/update/delete por la API.

### 5.2 Generación del folio
- `Postulacion.generate_folio(concurso)`: prefijo `PO` (ordinario) / `PE` (extraordinario) + `YY` + `MM`; toma el mayor `codigo_folio` con ese prefijo (`select_for_update`, `order_by('-codigo_folio')`) y suma 1; formato `{prefijo}{n:03d}`.
- `_guardar_con_folio(postulacion, intentos=3)`: si dos envíos simultáneos calculan el mismo folio, el UNIQUE rechaza uno (`IntegrityError`) y reintenta hasta 3 veces dentro de `transaction.atomic()`.
- **Riesgos:**
  - El correlativo se reinicia cada mes (no cada año, como dice el docstring).
  - `order_by('-codigo_folio')` es lexicográfico: con 1000+ folios en un mes, `PO26111000` < `PO2611999`, así que se recalcularía `PO26111000` y fallaría por UNIQUE en los 3 intentos.
  - `select_for_update` no bloquea nada en SQLite.

### 5.3 Campos JSON usados en búsquedas, reportes o lógica
| Campo JSON | Dónde | Uso |
|---|---|---|
| `Form2A.paso1_data.institucion` | `analytics.py` l. 282–283, 313 | top instituciones (`values(F('paso1_data__institucion'))`) |
| `Form2A.paso1_data.banco` | `analytics.py` l. 290–291, 316 | distribución de bancos |
| `Form2A.paso1_data.tipo_cuenta` | `analytics.py` l. 298–299, 319 | distribución de tipos de cuenta |
| `Form2A.paso1_data.correo` | `notificaciones.py` l. 25 | destinatario adicional de correos |
| `Form2A.paso4_data.monto_total` (+ `programa_caja`) | `subvencion/reglas.py`, `backend/views.py` `_error_envio` | reglas de envío y coincidencia de montos |
| `Form2B.paso7_data.presupuesto`, `incluyeServiciosHonorarios`, `justificacion*`, `servicios_file*`, `remuneraciones_file*`, `cotizacion_*` | `subvencion/reglas.py`, `subvencion/views.py` `_handle_files` | reglas de envío y rutas de archivos |
| `Form2A.paso1_data` (rut, correo, `certificado_fecha`, telefono, directiva[].telefono), `paso2_data` (rut, correo, telefono, `documento_representacion`), `paso6_data` (`docN`, `documentos`) | `subvencion/reglas.py` | validaciones de envío |
| Todas las claves de `pasoN_data` | `backend/views.py` `_parse_observaciones_campos`, `subvencion/subsanacion.py` | observaciones y bloqueo por campo durante la subsanación |
| `Postulacion.observaciones_campos` | `subsanacion.py`, serializers, frontend | estructura `{form: {paso: {campo: {motivo, valor_anterior}}}}` |

- **Búsquedas por texto:** ninguna sobre JSON. `search_fields` existe solo en el admin de Django (`usuario__email`, `concurso__nombre`, `codigo_folio`; formularios por `user__email`/nombre) y en `ConcursoViewSet` (`nombre`, `descripcion`). `PostulacionViewSet` declara `SearchFilter` pero **sin `search_fields`**. La búsqueda por folio del `AdminDashboard` se hace en el navegador, sobre la lista ya descargada.
- **Portabilidad:** las consultas `paso1_data__institucion` funcionan en SQLite y PostgreSQL (`analytics.py` tiene un respaldo en Python si fallan).

---

## 6. Riesgos para las fases siguientes

1. **Estado duplicado y deducido en el frontend:** cualquier cambio de estados exige tocar a la vez backend, comando de vencimiento, analytics, notificaciones, frontend (sobre todo `ListaPostulaciones.jsx`) y tests. Hay 30 filas ya desincronizadas que la migración de datos debe resolver de forma explícita.
2. **`'borrador'` se comparte con Concurso:** los reemplazos masivos de texto romperían la lógica de concursos.
3. **SQLite local vs. PostgreSQL en CI/producción:** `select_for_update`, `ALTER COLUMN`, `NOT NULL` y `UNIQUE` con NULL se comportan distinto. Las migraciones deben pasar el CI antes de cerrar cada fase.
4. **Activar los signals cambiaría el comportamiento** (crearía postulaciones `borrador` al guardar un formulario y afectaría `concursos_disponibles` y los conteos de analytics). Hay que decidirlo explícitamente, no "arreglarlo" de paso.
5. **Folio:** límite práctico de 999 por tipo y mes por el orden lexicográfico; cualquier cambio de formato debe preservar los folios ya emitidos (UNIQUE).
6. **Datos de prueba locales:** la mayoría de las 190 postulaciones vienen de seeds (189 sin folio). Las migraciones de datos deben probarse también contra datos "reales" de producción (respaldo de PostgreSQL), no solo contra estos.
