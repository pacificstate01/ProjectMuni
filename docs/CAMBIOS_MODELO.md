# Cambios al modelo de datos (rama `feature/ajustes-modelo-datos`)

Para el equipo que revisa y despliega estos cambios. Describe el modelo **tal como queda en el código**: las tablas de la sección A se generaron desde los metadatos de Django (`Model._meta`), no a mano.

- **Base:** `main` @ `a79857c`. `main` no avanzó desde que se creó la rama, así que el merge sería *fast-forward*.
- **Commits:** uno por fase, de la 0 a la 6 y la 8 (no hubo Fase 7), más uno con los ajustes de la prueba local.
- **Estado de cierre (2026-11-24):**
  - 114 tests en la suite (ver F.2).
  - `makemigrations --check` limpio.
  - Docker Compose levantado desde cero con una BD nueva, y flujo completo verificado de punta a punta en la Fase 8, antes de los ajustes de la prueba local (ver F.3).
- **Actualizado el 2026-11-30 (PR #43):** las tablas A y C reflejan el modelo actual, con los campos de archivo y sin la anulación desde `requiere_subsanacion`. Los cambios posteriores al cierre están resumidos en la [sección J](#j-cambios-posteriores-pr-43).
- **Actualizado el 2026-12-06 (correos al postulante):** tablas A.8 y A.9, relaciones en B, casos CP-27 a CP-31 en F y [sección N](#n-correos-al-postulante-y-comprobante-de-envío). La suite tiene ahora 190 tests (ver F.2).

---

## A. Modelos, campos, restricciones e índices

En "Restricciones / notas", `blank` significa que el campo es opcional en formularios y serializers; la nulabilidad en la BD está en la columna "Nulo". Las relaciones indican el modelo destino, `on_delete` y `related_name`.

### A.1 `users.CustomUser` (tabla `custom_user`)
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `password` | CharField(128) | no |  |  |
| `last_login` | DateTimeField | sí |  | blank |
| `is_superuser` | BooleanField | no | False |  |
| `username` | CharField(150) | no |  | UNIQUE |
| `first_name` | CharField(150) | no |  | blank |
| `last_name` | CharField(150) | no |  | blank |
| `is_staff` | BooleanField | no | False |  |
| `is_active` | BooleanField | no | True |  |
| `date_joined` | DateTimeField | no | now |  |
| `identification_type` | CharField(20) | no | 'rut' | choices: rut, passport |
| `rut` | CharField(20) | sí |  | blank |
| `rut_verificador` | CharField(1) | sí |  | blank |
| `rut_completo` | CharField(20) | sí |  | UNIQUE; blank |
| `passport` | CharField(50) | sí |  | blank |
| `person_type` | CharField(20) | no | 'natural' | choices: natural, juridica |
| `primer_nombre` | CharField(100) | sí |  | blank |
| `segundo_nombre` | CharField(100) | sí |  | blank |
| `primer_apellido` | CharField(100) | sí |  | blank |
| `segundo_apellido` | CharField(100) | sí |  | blank |
| `razon_social` | CharField(255) | sí |  | blank |
| `email` | EmailField(254) | no |  | UNIQUE |
| `is_inspector` | BooleanField | no | False |  |
| `can_create_admins` | BooleanField | no | False |  |
| `must_change_password` | BooleanField | no | False |  |
| `created_by` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL related_name=-; blank |
| `groups` | ManyToManyField | no |  | M2M → Group; blank |
| `user_permissions` | ManyToManyField | no |  | M2M → Permission; blank |

### A.2 `backend.Concurso` (tabla `backend_concurso`)
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `nombre` | CharField(200) | no |  |  |
| `descripcion` | TextField | no |  |  |
| `fondo` | CharField(100) | no | '' | blank |
| `tipo` | CharField(20) | no | 'ordinario' | choices: ordinario, extraordinario |
| `fecha_apertura` | DateTimeField | no | now |  |
| `fecha_cierre` | DateTimeField | no | now |  |
| `estado` | CharField(20) | no | 'borrador' | choices: borrador, activo, finalizado, cancelado |
| `creado_por` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL related_name=concursos_creados; blank |
| `fecha_creacion` | DateTimeField | no |  | auto_now_add; blank |
| `fecha_actualizacion` | DateTimeField | no |  | auto_now; blank |
| `archivado` | BooleanField | no | False | índice. Migración 0019 |
| `fecha_archivado` | DateTimeField | sí |  | blank |
| `archivado_por` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL related_name=concursos_archivados; blank |
- **CHECK** `concurso_cierre_despues_de_apertura`: `fecha_cierre >= fecha_apertura`.
  <sub>Django: `(AND: ('fecha_cierre__gte', F(fecha_apertura)))`</sub>

### A.3 `backend.Postulacion` (tabla `backend_postulacion`)
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `concurso` | ForeignKey | no |  | → Concurso on_delete=PROTECT related_name=postulaciones |
| `usuario` | ForeignKey | no |  | → CustomUser on_delete=PROTECT related_name=postulaciones |
| `estado` | CharField(20) | no | 'borrador' | choices: borrador, enviada, en_revision, requiere_subsanacion, admisible, no_admisible, anulada |
| `codigo_folio` | CharField(20) | sí |  | UNIQUE; blank |
| `form2a_completado` | BooleanField | no | False |  |
| `form2b_completado` | BooleanField | no | False |  |
| `form2a_fecha_completado` | DateTimeField | sí |  | blank |
| `form2b_fecha_completado` | DateTimeField | sí |  | blank |
| `comentarios_admin` | TextField | no | '' | blank |
| `rut_institucion` | CharField(12) | no | '' | índice; blank |
| `nombre_institucion` | CharField(255) | no | '' | blank |
| `titulo_proyecto` | CharField(300) | no | '' | blank |
| `monto_solicitado` | PositiveBigIntegerField | sí |  | blank |
| `observaciones_campos` | JSONField | no | dict | blank |
| `fecha_creacion` | DateTimeField | no |  | auto_now_add; blank |
| `fecha_actualizacion` | DateTimeField | no |  | auto_now; blank |
| `fecha_envio` | DateTimeField | sí |  | blank |
| `fecha_subsanacion` | DateTimeField | sí |  | blank |
| `evaluado_por` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL related_name=postulaciones_evaluadas; blank |
| `fecha_evaluacion` | DateTimeField | sí |  | blank |
| `archivada` | BooleanField | no | False | índice. Migración 0020 |
| `fecha_archivado` | DateTimeField | sí |  | blank |
| `archivado_por` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL related_name=postulaciones_archivadas; blank |

- **UNIQUE** (`concurso`, `usuario`) — `unique_together`
- **CHECK** `postulacion_fecha_envio_segun_estado`: `borrador` ⇒ sin `fecha_envio`; `enviada`, `en_revision`, `requiere_subsanacion`, `admisible` y `no_admisible` ⇒ con `fecha_envio`; `anulada` puede tenerla o no.
  <sub>Django: `(OR: (AND: ('estado', 'borrador'), ('fecha_envio__isnull', True)), (AND: ('estado__in', ['admisible', 'en_revision', 'enviada', 'no_admisible', 'requiere_subsanacion']), ('fecha_envio__isnull', False)), ('estado', 'anulada'))`</sub>
- **CHECK** `postulacion_subsanacion_con_fecha`: `requiere_subsanacion` ⇒ `fecha_subsanacion` no nula.
  <sub>Django: `(OR: (NOT (AND: ('estado', 'requiere_subsanacion'))), ('fecha_subsanacion__isnull', False))`</sub>
- **CHECK** `postulacion_dictamen_con_evaluador`: `admisible` / `no_admisible` ⇒ `evaluado_por` y `fecha_evaluacion` no nulos.
  <sub>Django: `(OR: (NOT (AND: ('estado__in', ['admisible', 'no_admisible']))), (AND: ('evaluado_por__isnull', False), ('fecha_evaluacion__isnull', False)))`</sub>
- **CHECK** `postulacion_enviada_con_folio`: Todo estado enviado (de `enviada` a `no_admisible`) ⇒ `codigo_folio` no nulo.
  <sub>Django: `(OR: (NOT (AND: ('estado__in', ['admisible', 'en_revision', 'enviada', 'no_admisible', 'requiere_subsanacion']))), ('codigo_folio__isnull', False))`</sub>
- **CHECK** `postulacion_envio_despues_de_creacion`: `fecha_envio` nula o `>= fecha_creacion`.
  <sub>Django: `(OR: ('fecha_envio__isnull', True), ('fecha_envio__gte', F(fecha_creacion)))`</sub>
- **Índice** `postulacion_concurso_estado`: ('concurso', 'estado')
- **Índice** `postulacion_fecha_envio`: ('fecha_envio')
- **Índice** `postulacion_estado_envio`: ('estado', 'fecha_envio')

### A.4 `backend.HistorialEstado` (tabla `backend_historialestado`)
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `postulacion` | ForeignKey | no |  | → Postulacion on_delete=PROTECT related_name=historial |
| `estado_anterior` | CharField(20) | no | '' | choices: borrador, enviada, en_revision, requiere_subsanacion, admisible, no_admisible, anulada; blank |
| `estado_nuevo` | CharField(20) | no |  | choices: borrador, enviada, en_revision, requiere_subsanacion, admisible, no_admisible, anulada |
| `usuario` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL related_name=cambios_de_estado; blank |
| `fecha` | DateTimeField | no | now |  |
| `motivo` | TextField | no | '' | blank |
| `origen` | CharField(20) | no | 'manual' | choices: manual, envio, sistema_vencimiento, sistema |
- **Índice** `historial_postulacion_fecha`: ('postulacion', 'fecha')

### A.5 `subvencion.Form2ASubmission` (tabla `subvencion_form2asubmission`)
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | AutoField | no |  | PK |
| `postulacion` | OneToOneField | no |  | UNIQUE; → Postulacion on_delete=PROTECT related_name=form2a |
| `schema_version` | PositiveSmallIntegerField | no | 1 |  |
| `paso1_data` | JSONField | no | dict |  |
| `paso2_data` | JSONField | no | dict |  |
| `paso3_data` | JSONField | no | dict |  |
| `paso4_data` | JSONField | no | dict |  |
| `paso5_data` | JSONField | no | dict |  |
| `paso6_data` | JSONField | no | dict |  |
| `fecha_creacion` | DateTimeField | no |  | auto_now_add; blank |
| `fecha_actualizacion` | DateTimeField | no |  | auto_now; blank |

### A.6 `subvencion.Form2BSubmission` (tabla `subvencion_form2bsubmission`)
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | AutoField | no |  | PK |
| `postulacion` | OneToOneField | no |  | UNIQUE; → Postulacion on_delete=PROTECT related_name=form2b |
| `schema_version` | PositiveSmallIntegerField | no | 1 |  |
| `paso1_data` | JSONField | no | dict |  |
| `paso2_data` | JSONField | no | dict |  |
| `paso3_data` | JSONField | no | dict |  |
| `paso4_data` | JSONField | no | dict |  |
| `paso5_data` | JSONField | no | dict |  |
| `paso6_data` | JSONField | no | dict |  |
| `paso7_data` | JSONField | no | dict |  |
| `fecha_creacion` | DateTimeField | no |  | auto_now_add; blank |
| `fecha_actualizacion` | DateTimeField | no |  | auto_now; blank |

### A.7 `subvencion.DocumentoAdjunto` (tabla `subvencion_documentoadjunto`)
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `postulacion` | ForeignKey | no |  | → Postulacion on_delete=CASCADE related_name=documentos |
| `archivo` | FileField(100) | no |  |  |
| `nombre_campo` | CharField(100) | no |  |  |
| `fecha_subida` | DateTimeField | no |  | auto_now_add; blank |
| `tamano_bytes` | BigIntegerField | sí |  | blank |

### A.8 `backend.NotificacionCorreo` (tabla `backend_notificacioncorreo`, migración 0021)
Cola de correos al postulante: una fila por correo y destinatario, escrita en la misma transacción que el cambio de estado (ver [sección N](#n-correos-al-postulante-y-comprobante-de-envío)).
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `postulacion` | ForeignKey | no |  | → Postulacion on_delete=CASCADE related_name=correos |
| `historial` | ForeignKey | sí |  | → HistorialEstado on_delete=CASCADE related_name=correos; blank |
| `tipo` | CharField(30) | no |  | choices: comprobante_envio, comprobante_reenvio, subsanacion, admisible, no_admisible, no_admisible_plazo, anulada |
| `destinatario` | EmailField(254) | no |  |  |
| `es_cuenta` | BooleanField | no | False | verdadero para el correo de la cuenta registrada |
| `asunto` | CharField(255) | no |  |  |
| `cuerpo` | TextField | no |  | se escribe al encolar y no se vuelve a generar |
| `estado_envio` | CharField(12) | no | 'pendiente' | choices: pendiente, enviando, enviado, fallido, descartado |
| `intentos` | PositiveSmallIntegerField | no | 0 |  |
| `proximo_intento` | DateTimeField | no | now |  |
| `bloqueado_hasta` | DateTimeField | sí |  | arriendo del proceso que lo está enviando; blank |
| `ultimo_error` | TextField | no | '' | blank |
| `creado` | DateTimeField | no | now |  |
| `enviado_en` | DateTimeField | sí |  | blank |
- **Única** `correo_unico_por_cambio`: (`historial`, `destinatario`).
- **Índice** `correo_por_enviar`: (`estado_envio`, `proximo_intento`).
- Se llama `estado_envio` y no `estado` porque `test_ningun_otro_codigo_asigna_el_estado` rechaza cualquier `.estado =` fuera de la máquina de estados.

### A.9 `backend.ComprobanteEnvio` (tabla `backend_comprobanteenvio`, migración 0022)
Registro congelado de lo enviado en cada envío; su SHA-256 es el código de verificación del comprobante.
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `postulacion` | ForeignKey | no |  | → Postulacion on_delete=PROTECT related_name=comprobantes |
| `historial` | OneToOneField | no |  | → HistorialEstado on_delete=CASCADE related_name=comprobante |
| `numero_envio` | PositiveSmallIntegerField | no |  | 1 el primer envío, 2 el primer reenvío… |
| `fecha_envio` | DateTimeField | no |  |  |
| `datos` | JSONField | no |  | folio, concurso, institución, proyecto, monto, los dos formularios y las rutas de los archivos |
| `sha256` | CharField(64) | no |  | SHA-256 de `datos` como JSON canónico |
| `creado` | DateTimeField | no |  | auto_now_add; blank |
- **Única** `comprobante_unico_por_envio`: (`postulacion`, `numero_envio`).

### A.10 `users.RegistroCuentaPersonal` (tabla `registro_cuenta_personal`, migración users 0007)
Auditoría de las cuentas de personal: quién creó, deshabilitó o activó cada una, y cuándo. Solo se agregan filas.
| Campo | Tipo | Nulo | Default | Restricciones / notas |
|---|---|---|---|---|
| `id` | BigAutoField | no |  | PK |
| `fecha` | DateTimeField | no |  | auto_now_add; índice |
| `accion` | CharField(20) | no |  | `creada`, `deshabilitada` o `activada` |
| `actor` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL; vacío para un comando del servidor (`create_users.py`) |
| `actor_descripcion` | CharField(255) | no |  | "Nombre (correo) [rol]" o el comando, copiado como texto |
| `cuenta` | ForeignKey | sí |  | → CustomUser on_delete=SET_NULL |
| `cuenta_descripcion` | CharField(255) | no |  | "Nombre (correo)", copiado como texto |
| `rol` | CharField(30) | no |  | Rol de la cuenta en ese momento |

### Notas

- `CustomUser` es el modelo de usuario. No cambió en esta rama; se incluye porque aparece en todas las relaciones.
- **Usuario técnico "Sistema"** (`sistema@sistema.invalid`, inactivo, no puede iniciar sesión). Queda como `evaluado_por` cuando el sistema cierra una postulación sin un revisor conocido, porque la BD exige que todo dictamen tenga evaluador.
- **`DocumentoAdjunto` no se usa en ninguna parte** (los documentos se guardan como rutas dentro de `pasoN_data`). Ya existía en `main` y se dejó intacto. Su FK es `CASCADE`, la única que no es `PROTECT` hacia `Postulacion`. Se puede eliminar en una fase futura.
- **Borrado de postulaciones.** Solo se puede borrar un borrador vacío: `Postulacion.delete()`, `PostulacionQuerySet.delete()` y el admin lo impiden en los demás casos (`BorradoNoPermitido`). `eliminar_datos_de_prueba()` existe solo para el seed.
- `codigo_folio` tiene formato `PO` + AAMM + correlativo (p. ej. `PO2611001`). Se asigna en el primer envío y se conserva en los reenvíos.

---

## B. Relaciones (para el diagrama ER)

| Desde | Hacia | Cardinalidad | FK / campo | `on_delete` |
|---|---|---|---|---|
| Postulacion | Concurso | N : 1 | `concurso` | PROTECT |
| Postulacion | CustomUser (postulante) | N : 1 | `usuario` | PROTECT |
| Postulacion | CustomUser (evaluador) | N : 0..1 | `evaluado_por` | SET_NULL |
| Postulacion × (concurso, usuario) | — | único | `unique_together` | — |
| Form2ASubmission | Postulacion | 0..1 : 1 | `postulacion` (OneToOne) | PROTECT |
| Form2BSubmission | Postulacion | 0..1 : 1 | `postulacion` (OneToOne) | PROTECT |
| HistorialEstado | Postulacion | N : 1 (1..N filas por postulación) | `postulacion` | PROTECT |
| HistorialEstado | CustomUser | N : 0..1 (`NULL` = sistema) | `usuario` | SET_NULL |
| Concurso | CustomUser (creador) | N : 0..1 | `creado_por` | SET_NULL |
| CustomUser | CustomUser (quién lo creó) | N : 0..1 | `created_by` | SET_NULL |
| DocumentoAdjunto (sin uso) | Postulacion | N : 1 | `postulacion` | CASCADE |
| NotificacionCorreo | Postulacion | N : 1 | `postulacion` | CASCADE |
| NotificacionCorreo | HistorialEstado (el cambio que lo generó) | N : 0..1 | `historial` | CASCADE |
| ComprobanteEnvio | Postulacion | N : 1 (uno por envío) | `postulacion` | PROTECT |
| ComprobanteEnvio | HistorialEstado (el envío) | 0..1 : 1 | `historial` (OneToOne) | CASCADE |
| RegistroCuentaPersonal | CustomUser (quién lo hizo) | N : 0..1 (`NULL` = comando) | `actor` | SET_NULL |
| RegistroCuentaPersonal | CustomUser (la cuenta) | N : 0..1 | `cuenta` | SET_NULL |

```mermaid
erDiagram
    CustomUser ||--o{ Postulacion : "postula (usuario)"
    CustomUser |o--o{ Postulacion : "evalúa (evaluado_por)"
    CustomUser |o--o{ Concurso : "crea (creado_por)"
    Concurso ||--o{ Postulacion : "recibe"
    Postulacion ||--o| Form2ASubmission : "F-2.A"
    Postulacion ||--o| Form2BSubmission : "F-2.B"
    Postulacion ||--|{ HistorialEstado : "historial"
    CustomUser |o--o{ HistorialEstado : "cambia estado"
    Postulacion ||--o{ DocumentoAdjunto : "sin uso"
    HistorialEstado ||--o{ NotificacionCorreo : "genera correos"
    Postulacion ||--o{ NotificacionCorreo : "correos"
    HistorialEstado ||--o| ComprobanteEnvio : "envío"
    Postulacion ||--o{ ComprobanteEnvio : "comprobantes"
    CustomUser |o--o{ RegistroCuentaPersonal : "actor / cuenta"
```

Correos y comprobantes se borran en cascada con su fila de historial, para que `seed_test_data --clear` (que borra el historial de los datos de prueba) siga funcionando. En la aplicación nunca se borra un historial, y la FK del comprobante a la postulación es `PROTECT`, como la del historial.

**Cambios respecto a `main`:**
- Antes, los formularios colgaban de `(user, concurso)` con `unique_together` y tenían `estado` y `fecha_envio` propios, sin vínculo directo con la postulación.
- Ahora cada formulario pertenece 1:1 a su `Postulacion`, y la postulación es la única que tiene estado.
- La completitud de cada formulario se guarda en `Postulacion.formX_completado` y `formX_fecha_completado`.

---

## C. Estados y transiciones finales

Fuente única: `Backend/backend/estados.py`, con su espejo en el frontend en `src/constants/estados.js`. El **único** código que cambia `Postulacion.estado` es `backend/maquina_estados.cambiar_estado()`. Esa función:
- bloquea la fila (`select_for_update`);
- valida la transición sobre la fila ya bloqueada;
- actualiza los campos ligados al nuevo estado;
- escribe una fila de `HistorialEstado`;
- en la misma transacción, congela el comprobante de un envío (`ComprobanteEnvio`) y encola los correos al postulante (`NotificacionCorreo`), que se envían después del commit (sección N).

| Estado | Etiqueta | Grupo | Antes en `main` |
|---|---|---|---|
| `borrador` | Borrador | editable | `borrador` |
| `enviada` | Enviada | en evaluación | `enviada` |
| `en_revision` | En revisión | en evaluación | `revisando` |
| `requiere_subsanacion` | Requiere subsanación | editable / en evaluación | `subsanacion` |
| `admisible` | Admisible | resuelto (final) | `aprobada` |
| `no_admisible` | No admisible | resuelto (final) | `rechazada` |
| `anulada` | Anulada | final | — (nuevo) |

La migración `backend/0012` convierte los valores antiguos y es reversible.

| Desde | Hacia | Origen permitido | Quién / disparador | Condiciones |
|---|---|---|---|---|
| `borrador` | `enviada` | `envio` | Postulante (`submit_postulacion`) | Concurso abierto; F-2.A y F-2.B marcados como enviados; montos F-2.A paso 4 = F-2.B paso 7. Asigna folio y `fecha_envio`. |
| `borrador` | `anulada` | `manual` | Inspector-Jefe | Motivo obligatorio |
| `enviada` | `en_revision` | `manual` | Revisor (`evaluate` → `iniciar_revision`) | — |
| `enviada` | `anulada` | `manual` | Inspector-Jefe | Motivo obligatorio |
| `en_revision` | `requiere_subsanacion` | `manual` | El revisor que inició la revisión o el Inspector Jefe (`solicitar-correccion`) | Guarda `fecha_subsanacion`, observaciones por campo y desbloquea formularios |
| `en_revision` | `admisible` | `manual` | El revisor que inició la revisión o el Inspector Jefe (`declarar_admisible`) | Registra `evaluado_por` y `fecha_evaluacion` |
| `en_revision` | `no_admisible` | `manual` | El revisor que inició la revisión o el Inspector Jefe (`declarar_no_admisible`) | Motivo obligatorio en la API |
| `requiere_subsanacion` | `enviada` | `envio` | Postulante (reenvío) | Dentro de los 15 días; formularios desbloqueados vueltos a enviar |
| `requiere_subsanacion` | `no_admisible` | `sistema_vencimiento` | `expire_subsanaciones` (scheduler, cada hora) | Plazo de 15 días vencido. Conserva al revisor que pidió la subsanación (o "Sistema"). Se muestra como "No admisible por plazo vencido" (`vencida_por_plazo`). |
| `admisible`, `no_admisible`, `anulada` | — | — | — | Estados finales |

**Errores de la máquina de estados → HTTP:**

| Error | Código | Cuándo |
|---|---|---|
| `TransicionInvalida` | 409 | La transición no está permitida desde el estado actual |
| `PermisoInsuficiente` | 403 | Quien la pide no tiene el rol necesario |
| `MotivoObligatorio` | 400 | Falta el motivo |

Todos heredan de `ErrorDeDominio`.

**Concurrencia.** Si dos decisiones o envíos sobre la misma postulación llegan a la vez, gana uno y el otro recibe 409 o 400 (probado en CP-22 y CP-25).

---

## D. Esquema de `HistorialEstado`

Tabla `backend_historialestado`. Es de solo escritura desde `cambiar_estado()` y `registrar_creacion()`: el admin la muestra en modo lectura y no se puede borrar (FK `PROTECT`).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | BigAutoField | no | PK |
| `postulacion` | FK → Postulacion (PROTECT, `related_name='historial'`) | no | Postulación afectada |
| `estado_anterior` | CharField(20), choices de estados | no (`''` en la fila de creación) | Estado previo |
| `estado_nuevo` | CharField(20), choices de estados | no | Estado resultante |
| `usuario` | FK → CustomUser (SET_NULL, `related_name='cambios_de_estado'`) | sí | Quién lo hizo; `NULL` = sistema |
| `fecha` | DateTimeField, default `now` | no | Momento del cambio (el mismo que se escribe en la postulación) |
| `motivo` | TextField, default `''` | no | Comentario, motivo de anulación o de no admisibilidad, o texto del sistema |
| `origen` | CharField(20): `manual` · `envio` · `sistema_vencimiento` · `sistema` | no | Qué disparó el cambio |

- **Índice:** `historial_postulacion_fecha (postulacion, fecha)`.
- **Primera fila de cada postulación:** `'' → borrador`, con origen `sistema` y motivo "Postulación iniciada".
- **Datos existentes:** la migración `backend/0014` creó una fila inicial para cada postulación anterior a la rama.
- **API:** `GET /api/postulaciones/{id}/historial/`. Los revisores ven el nombre de quien hizo cada cambio; el postulante ve "Municipalidad", "Usted" o "Sistema".

---

## E. Columnas promovidas desde JSON y esquemas

### Columnas promovidas en `Postulacion`

Se sincronizan en cada guardado del formulario (`subvencion/columnas.py`, desde el serializer), sin triggers. La migración `backend/0015` y `subvencion/0011` las rellenaron para los datos existentes.

| Columna | Tipo | Origen en el JSON | Uso |
|---|---|---|---|
| `rut_institucion` | CharField(12), indexada, normalizada `76354771-K` | F-2.A `paso1.rut` | búsqueda, admin, exportaciones |
| `nombre_institucion` | CharField(255) | F-2.A `paso1.institucion` | búsqueda, ranking de analytics, exportaciones |
| `monto_solicitado` | PositiveBigIntegerField (pesos, entero) | F-2.A `paso4.monto_total` | exportaciones, reportes |
| `titulo_proyecto` | CharField(300) | F-2.B `paso1.titulo` | búsqueda, exportaciones |

### Esquemas JSON versionados

- **Archivos:** `Backend/subvencion/schemas/<form>_v<versión>/<paso>.json`, en JSON Schema 2020-12, uno por paso (13 en total).
- **Versión:** cada formulario guarda la suya en `schema_version`; la vigente es `esquemas.SCHEMA_VERSION_ACTUAL = 1`.
- **En cada guardado:** se validan tipos, catálogos y largos, y se rechazan las claves desconocidas (`additionalProperties: false`).
- **Al marcar el formulario como enviado:** además se exigen los campos `required` con valor no vacío, y se aplican las reglas de negocio de `subvencion/reglas.py`.
- **Formato de error:** `{"detail": "...", "campos": {"paso1.correo": "Formato inválido."}}`.
- **Cambios de versión:** las versiones publicadas no se editan. Se crea una carpeta `_v2`, se registra el paso en `esquemas.MIGRACIONES` y se migra con `esquemas.migrar_form(form, desde, hacia)`. El procedimiento está en `docs/esquemas-json.md`.

| Form | Paso | Propiedades | Obligatorios al enviar | Claves de archivo (`patternProperties`) |
|---|---|---|---|---|
| F-2.A | paso1 | 22 | `institucion`, `numero_decreto`, `entidad_decreto`, `fecha_decreto`, `rut`, `domicilio`, `telefono`, `correo`, `correo_confirmacion`, `banco`, `tipo_cuenta`, `numero_cuenta`, `objetivos`, `certificado_numero`, `certificado_fecha`, `certificado_institucion`, `directiva` | — |
| F-2.A | paso2 | 11 | `nombre`, `rut`, `domicilio`, `telefono`, `correo`, `correo_confirmacion` | — |
| F-2.A | paso3 | 3 | `areas_destino`, `colaboracion_municipal` | — |
| F-2.A | paso4 | 5 | `monto_total`, `plazo_maximo`, `programa_caja` | — |
| F-2.A | paso5 | 3 | — | — |
| F-2.A | paso6 | 5 | — | `^doc\d{1,2}$` |
| F-2.B | paso1 | 7 | `titulo`, `pregunta1`, `pregunta2`, `pregunta3`, `pregunta4` | — |
| F-2.B | paso2 | 3 | `objetivoGeneral`, `objetivosEspecificos` | — |
| F-2.B | paso3 | 5 | `numeroBeneficiariosDirectos`, `caracteristicasBeneficiariosDirectos`, `numeroBeneficiariosIndirectos`, `caracteristicasBeneficiariosIndirectos` | — |
| F-2.B | paso4 | 7 | `criteriosSeleccionados` | — |
| F-2.B | paso5 | 3 | `actividades` | — |
| F-2.B | paso6 | 2 | `resultados` | — |
| F-2.B | paso7 | 7 | `presupuesto` | `^(servicios\|remuneraciones)_file_\d{1,2}$`, `^cotizacion_cat\d{1,2}_file\d{1,2}$` |

Todos los pasos tienen `additionalProperties: false`. Los documentos del F-2.A paso 6 que exige `reglas.py` al enviar son: doc1–doc4, doc7, doc8 y doc14, más doc5 cuando la organización indica en el paso 5 que ha participado en programas anteriores (ver la sección Q).

---

## F. Resultados de las pruebas

### F.1 Casos CP-21 a CP-31 (`Backend/backend/test_casos_prueba.py`)

Los resultados son del commit `d45541b`, en SQLite local y en PostgreSQL 15 (contenedor local y CI, run 45323494167). Los casos marcados con † dependen de bloqueos de fila y solo corren en PostgreSQL; en SQLite se omiten.

| Caso | Prueba | SQLite | PostgreSQL / CI |
|---|---|---|---|
| CP-21 | Formulario sin postulación, o con postulación inexistente → `IntegrityError` | ✅ | ✅ |
| CP-21 | Segundo formulario para la misma postulación → `IntegrityError` | ✅ | ✅ |
| CP-22 | Transición no permitida se rechaza y no deja historial (4 casos) | ✅ | ✅ |
| CP-22 | La API responde 409 sin tocar el estado ni el historial | ✅ | ✅ |
| CP-22 † | Dos evaluaciones simultáneas (hilos, 3 rondas): una se confirma, una sola fila en el historial | omitido | ✅ |
| CP-23 | Registro con `schema_version` anterior se lee y migra con `migrar_form` | ✅ | ✅ |
| CP-23 | Migración sin paso registrado, o hacia atrás, falla sin tocar el formulario | ✅ | ✅ |
| CP-23 | Claves desconocidas o tipos erróneos → 400 con el campo exacto; nada se guarda | ✅ | ✅ |
| CP-24 | Subida y reemplazo: nombre nuevo, el archivo anterior se borra tras el commit | ✅ | ✅ |
| CP-24 | Falla la BD después de subir a MinIO → se borra lo subido y la BD se revierte | ✅ | ✅ |
| CP-24 | Falla MinIO después de escribir en la BD → se revierte todo, incluido el JSON | ✅ | ✅ |
| CP-24 | No se puede borrar el reemplazado → queda sin referencia; `verificar_integridad --purgar` lo limpia | ✅ | ✅ |
| CP-24 | Un archivo citado en una subsanación no se borra | ✅ | ✅ |
| CP-25 | Reenvío dentro de plazo y luego vencimiento → queda `enviada` | ✅ | ✅ |
| CP-25 | Postulación vencida no se puede reenviar → queda `no_admisible` | ✅ | ✅ |
| CP-25 † | Reenvío y vencimiento simultáneos (4 rondas): un solo resultado, historial coherente | omitido | ✅ |
| CP-26 | `verificar_integridad` coincide con el manifiesto; cualquier conteo distinto falla | ✅ | ✅ |
| CP-26 | Archivo faltante falla aunque los conteos coincidan; salida JSON para scripts | ✅ | ✅ |
| CP-26 | Respaldo → cambios → `restore.sh` → verificación (`scripts/probar_restauracion.sh`) | — | ✅ (job "Stack completo") |
| CP-27 | Al enviar: un comprobante por destinatario (cuenta y correo de la institución), con estado, datos y código; al reenviar, el comprobante de reenvío (envío N° 2 y fecha del primer envío) | ✅ | ✅ |
| CP-27 | `verificar_comprobante`: código correcto, código ajeno, registro alterado y columnas alteradas (fecha, número de envío) | ✅ | ✅ |
| CP-27 | Un documento citado por un comprobante no se borra al reemplazarlo | ✅ | ✅ |
| CP-28 | Correo de subsanación: estado, plazo y cada campo con su nombre en el formulario y su motivo | ✅ | ✅ |
| CP-29 | Correos de resultado: admisible, no admisible, no admisible por plazo vencido (proceso automático) y anulada; sin correo al anular un borrador nunca enviado o al iniciar la revisión | ✅ | ✅ |
| CP-30 | Servidor de correo caído: 200, estado e historial guardados, correo pendiente con su error; enviado una sola vez, con el mismo `Message-ID` del intento fallido, cuando el servidor vuelve | ✅ | ✅ |
| CP-30 | Sin envío inmediato la petición no habla con el servidor; destinatario rechazado (550) no afecta al otro; error al redactar no pierde el envío; configuración rota tras el commit no responde 500 | ✅ | ✅ |
| CP-30 | Intentos agotados → fallido; correos viejos descartados y reenviables a mano; cambio revertido → sin correo | ✅ | ✅ |
| CP-31 † | Dos procesos enviando la cola a la vez (hilos, cada uno con filas propias): cada correo sale una sola vez | omitido | ✅ (5 de 5 corridas) |

- **CP-25:** en las corridas de PostgreSQL ganaron tanto el reenvío como el vencimiento según la ronda. Es decir, la carrera es real y el bloqueo la resuelve.
- **CP-27 a CP-31** se corrieron el 2026-12-06 en SQLite local y en un PostgreSQL 15 local (contenedor desechable), antes del CI.
- **CP-24:** reveló un bug real, corregido en la Fase 6. Antes se borraba el archivo anterior *antes* de subir el nuevo y sin transacción, así que una falla dejaba a la BD apuntando a un archivo inexistente.

### F.2 Suite completa

| Entorno | Tests | Resultado |
|---|---|---|
| SQLite (local, correos al postulante, 2026-12-06) | 190 | OK (3 omitidos: los † de arriba) |
| PostgreSQL 15 (contenedor local, correos al postulante, 2026-12-06) | 190 | OK |
| SQLite (local, antes de los correos, `main` @ `37f67fd`) | 162 | OK (2 omitidos) |
| SQLite (local, ajustes de la prueba local) | 114 | OK (2 omitidos: los † de arriba) |
| SQLite (local, Fase 8) | 108 | OK (2 omitidos: los † de arriba) |
| PostgreSQL 15 (contenedor local, Fase 6) | 108 | OK |
| CI GitHub Actions (PostgreSQL 15 + frontend + stack Docker), commit `d45541b` | 108 | OK, los 3 jobs en verde |
| `makemigrations --check` | — | *No changes detected* |

La línea base en `main` era de 46 tests.

### F.3 Arranque en limpio y flujo completo (Fase 8)

`docker compose` se levantó con volúmenes nuevos (BD y bucket vacíos) a partir del contenido exacto del commit. El recorrido se hizo por HTTP, pasando por nginx, contra PostgreSQL 15 y MinIO:

| # | Paso | Resultado |
|---|---|---|
| 1 | Stack arriba (nginx + /api/health/) | ✅ {"status": "ok"} |
| 2 | Frontend servido por nginx | ✅ |
| 3 | Crear Inspector-Jefe inicial (create_users.py) | ✅ |
| 4 | Login Inspector-Jefe (portal admin) | ✅ |
| 5 | Jefe crea un revisor | ✅ 201 |
| 6 | Login revisor | ✅ |
| 7 | Crear 3 concursos activos | ✅ [1, 2, 3] |
| 8 | Registro de postulante | ✅ 201 |
| 9 | Login de postulante | ✅ |
| 10 | Iniciar postulación (concurso 1) -> borrador | ✅ 201 |
| 11 | FORM2A: guardar borrador con todos los pasos | ✅ 201 |
| 12 | FORM2A: subir 15 documentos a MinIO | ✅ 200 |
| 13 | FORM2A: marcar como enviado (validación completa de esquema) | ✅ 200 |
| 14 | FORM2B: guardar borrador con todos los pasos | ✅ 201 |
| 15 | FORM2B: subir 1 documentos a MinIO | ✅ 200 |
| 16 | FORM2B: marcar como enviado (validación completa de esquema) | ✅ 200 |
| 17 | Enviar postulación -> enviada con folio | ✅ PO2611001 |
| 18 | Documento devuelto como URL firmada | ✅ |
| 19 | Descargar documento desde MinIO por la URL firmada | ✅ 200 |
| 20 | Formulario enviado ya no es editable | ✅ 403 |
| 21 | Revisor ve la postulación enviada en el panel | ✅ |
| 22 | Transición inválida (enviada -> admisible) rechazada con 409 | ✅ 409 |
| 23 | Revisor inicia revisión -> en_revision | ✅ |
| 24 | Revisor solicita subsanación -> requiere_subsanacion | ✅ |
| 25 | Postulante reemplaza el documento observado | ✅ |
| 26 | Postulante vuelve a marcar F-2.A como enviado | ✅ |
| 27 | Reenvío de la subsanación -> enviada (mismo folio) | ✅ |
| 28 | Revisor declara admisible -> admisible | ✅ |
| 29 | Historial completo y en orden | ✅ borrador → enviada → en_revision → requiere_subsanacion → enviada → en_revision → admisible |
| 30 | Iniciar postulación (concurso 2) -> borrador | ✅ 201 |
| 31 | FORM2A: guardar borrador con todos los pasos | ✅ 201 |
| 32 | FORM2A: subir 15 documentos a MinIO | ✅ 200 |
| 33 | FORM2A: marcar como enviado (validación completa de esquema) | ✅ 200 |
| 34 | FORM2B: guardar borrador con todos los pasos | ✅ 201 |
| 35 | FORM2B: subir 1 documentos a MinIO | ✅ 200 |
| 36 | FORM2B: marcar como enviado (validación completa de esquema) | ✅ 200 |
| 37 | Enviar postulación -> enviada con folio | ✅ PO2611002 |
| 38 | Segunda postulación en requiere_subsanacion | ✅ |
| 39 | Simular que pasaron 16 días desde la solicitud | ✅ |
| 40 | Scheduler: expire_subsanaciones -> no_admisible | ✅ Postulacion 2: requiere_subsanacion -> no_admisible (sistema_vencimiento) por sistema |
| 41 | Historial registra el vencimiento con origen sistema | ✅ |
| 42 | Reenvío después del vencimiento rechazado | ✅ 400 |
| 43 | Revisor (no jefe) no puede anular: 403 | ✅ 403 |
| 44 | Anular sin motivo: 400 | ✅ 400 |
| 45 | Inspector-Jefe anula con motivo -> anulada | ✅ |
| 46 | verificar_integridad: BD y MinIO coinciden | ✅ postulaciones            3 / objetos                 33 / OK: base de datos y archivos coinciden. |
| 47 | Estadísticas del panel responden | ✅ {"totalConcursos": 3, "totalPostulaciones": 3, "postulacionesPendientes": 0, "totalUsuarios": 5} |

**47 de 47 pasos OK.** El script del recorrido no se versiona: es una verificación puntual de cierre. El escenario de restauración, en cambio, quedó en `scripts/probar_restauracion.sh` y corre en el CI.

---

## G. Cambios en endpoints y en roles/permisos

### Endpoints nuevos

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `POST /api/postulaciones/iniciar/` `{concurso_id}` | Postulante | Crea la postulación en `borrador` (201), o devuelve la existente (200). El frontend ya no lo llama: la postulación se crea al guardar o enviar por primera vez un formulario. |
| `POST /api/postulaciones/{id}/anular/` `{motivo}` | Inspector-Jefe | Anula desde `borrador` o `enviada` (desde el PR #43 ya no desde `requiere_subsanacion`). |
| `GET /api/postulaciones/{id}/historial/` | Revisor (cualquiera) / postulante (solo las suyas) | Historial de estados. |

### Endpoints que cambian

| Endpoint | Antes (`main`) | Ahora |
|---|---|---|
| `POST /api/postulaciones/{id}/evaluate/` | `accion`: `iniciar_revision`, `aprobar`, `rechazar`; aprobar y rechazar eran posibles desde `enviada` | `accion`: `iniciar_revision`, `declarar_admisible`, `declarar_no_admisible`. Dictaminar exige `en_revision`. Transición inválida → **409**. |
| `POST /api/postulaciones/{id}/solicitar-correccion/` | Desde `enviada` o `revisando` | Solo desde `en_revision`. Inválida → 409. |
| `POST /api/postulaciones/submit_postulacion/` | Creaba la postulación si no existía | Solo envía o reenvía una existente (creada al guardar un formulario, o con `iniciar`). Valida concurso, formularios completos y montos. |
| `GET /api/postulaciones/` (revisores) | Todas, incluidos borradores | Solo las enviadas alguna vez, ordenadas por `-fecha_envio` (usa índice). `?search=` busca en folio, institución, RUT, título y correo. |
| Respuesta de una postulación | Ids de formularios por subconsulta | Agrega `rut_institucion`, `nombre_institucion`, `titulo_proyecto`, `monto_solicitado` e ids desde la relación 1:1. Los estados usan los nombres nuevos. |
| `POST/PATCH /api/subvencion/form2a/` y `form2b/` | El formulario tenía `estado` propio | `estado` es solo la *intención* (`borrador` / `enviada`) y no se guarda. Ver detalle abajo. |
| `GET /api/concursos/{id}/` (postulante) | Solo concursos activos | También los concursos a los que postuló, en cualquier estado. La lista sigue mostrando solo los activos. |
| `PUT/PATCH /api/concursos/{id}/` | Se podía editar en cualquier estado | Un concurso `finalizado` o `cancelado` no se edita, y uno con postulaciones no vuelve a `borrador` → **409**. |
| Respuesta de una postulación (estado del concurso) | No venía | Agrega `concurso_estado`. |
| `campos_observados` de un formulario | `{motivo}` por campo | `{motivo, corregido}`: `corregido` indica que el valor guardado ya es distinto del observado. |
| Archivos subidos | Se sobrescribían en la misma ruta | Ver detalle abajo. |
| `GET /api/admin/stats/`, `/api/analytics/*`, exportaciones CSV/Excel | Claves `aprobadas` / `rechazadas`; incluían borradores | Claves `admisibles`, `no_admisibles`, `en_revision`, `requiere_subsanacion`, `anuladas`, `tasa_admisibilidad`. Los borradores se excluyen. Las exportaciones agregan Folio, Institución, RUT, Título y Monto. |

**Detalle de los formularios (`/api/subvencion/form2a/` y `form2b/`):**
- La respuesta agrega `completado`, `editable`, `postulacion_estado` y `schema_version`.
- Los errores vuelven por campo: `{"detail", "campos"}`.
- Las claves desconocidas se rechazan.
- Marcar como enviado exige mandar **todos** los pasos en la misma petición. Es lo que hace el frontend.

**Detalle de los archivos subidos:**
- Cada subida recibe un nombre único: `<campo>_<id>_<hex>.<ext>`.
- Guardado y subida van en una sola transacción, con compensación si algo falla.
- El archivo reemplazado se borra después del commit.

### Cambios de pantalla tras la prueba local

- **Concursos:** se elige borrador o activo al crear. Los cerrados no se editan y su estado se muestra al revisar una postulación.
- **Borradores:** abrir un concurso no crea una postulación. El borrador se guarda al avanzar con "Siguiente" o con "Guardar Borrador"; "Atrás" y los números de paso solo actualizan uno que ya existe. El paso 7 del F-2.B (presupuesto y sus archivos) se guarda con los botones de guardar o enviar.
- **Subsanación:** F-2.A y F-2.B se corrigen en cualquier orden y se envían desde cualquier paso. Los campos corregidos se marcan en verde.
- **Panel:** las cinco tarjetas de concursos van en una fila y los textos largos no desbordan en la comparación ANTES/AHORA.

### Comandos y scripts nuevos o cambiados

| Comando o script | Qué hace |
|---|---|
| `manage.py verificar_integridad [--json] [--esperado manifiesto.json] [--purgar --horas N]` | Revisa que BD y MinIO coincidan y compara con un punto de respaldo. |
| `scripts/backup.sh` | Crea un punto conjunto: `backups/puntos/<fecha>/` con `db.sql.gz`, `minio/` y `manifiesto.json`. |
| `scripts/restore.sh <punto> [--si]` | Restaura BD y bucket al mismo punto y verifica. Reemplaza a `restaurar.sh`. |
| `scripts/verificar_restauracion.sh <punto>` | Solo la verificación contra un punto. |
| `scripts/probar_restauracion.sh` | Simulacro completo para TEST y CI. |
| `manage.py expire_subsanaciones` | Usa la máquina de estados: destino `no_admisible`, origen `sistema_vencimiento`. Desde la sección N, un error en una postulación se registra y no detiene a las demás. |
| `manage.py tareas_programadas [--una-vez]` | (Sección N) El proceso del `scheduler`: envía los correos en cola cada minuto y corre `expire_subsanaciones` cada hora. |
| `manage.py enviar_correos [--listar [--todos] [--folio F]] [--reintentar ID…] [--reintentar-fallidos]` | (Sección N) La cola de correos a mano. |
| `manage.py verificar_comprobante FOLIO [CODIGO]` | (Sección N) Comprueba el código de un comprobante de envío. |

La documentación de respaldos está en `scripts/RESPALDOS.md`.

### Roles y permisos

| Acción | Postulante | Revisor (`is_inspector`) | Inspector-Jefe (`can_create_admins`) |
|---|---|---|---|
| Iniciar, editar y enviar su postulación | ✅ (solo en `borrador` / `requiere_subsanacion` y con el formulario no enviado) | ❌ | ❌ |
| Ver formularios | solo los propios | todos | todos |
| Editar formularios de un postulante | — | ❌ (403) | ❌ (403) |
| Iniciar revisión, dictaminar, pedir subsanación | ❌ | ✅ | ✅ |
| **Anular** (nuevo) | ❌ | ❌ (403) | ✅ con motivo |
| Ver historial | el propio, con nombres de revisores ocultos | ✅ | ✅ |
| Cambiar `estado` desde el admin de Django | — | ❌ (solo lectura) | ❌ (solo lectura) |
| Borrar una postulación | ❌ | ❌ | solo borradores vacíos (admin) |
| Borrar usuarios o concursos con postulaciones | — | — | ❌ (la FK `PROTECT` lo impide) |
| Crear inspectores y borrar concursos sin postulaciones | ❌ | ❌ | ✅ (sin cambios) |

---

## H. Horas aproximadas por fase

Es tiempo de trabajo, estimado con las marcas de tiempo de los commits y de los logs de cada fase. **No incluye** el tiempo de revisión del usuario entre fases ni las esperas del CI.

| Fase | Contenido | Commit | Horas aprox. |
|---|---|---|---|
| 0 | Auditoría y respaldo | `f1d2b46` | 0,7 |
| 1 | Estados canónicos | `ffe7481` | 0,4 |
| 2 | Formularios 1:1 con la postulación | `311be51` | 0,6 |
| 3 | `HistorialEstado` y máquina de estados única | `fa712eb` | 0,4 |
| 4 | Columnas promovidas y esquemas JSON versionados | `c748a0d` | 0,7 |
| 5 | Restricciones, anulación e índices (incluye la corrección del CI en PostgreSQL y el orden del panel) | `66f93e5` | 2,0 |
| 6 | Pruebas CP-21 a CP-26, corrección de la subida de archivos y restauración conjunta | `d45541b` | 0,8 |
| 7 | — (no se indicó) | — | — |
| 8 | Cierre: verificación en limpio, este documento y análisis de merge | `f22015f` | 0,6 |
| — | Ajustes tras la prueba local | (este commit) | no estimado |
| **Total (fases 0 a 8)** | | | **≈ 6,2 h** |

---

## I. Riesgos de hacer merge a `main`

`main` sigue en `a79857c` (la base de la rama), así que **no hay conflictos de Git**. Los riesgos son de despliegue:

1. **Migraciones de datos en producción.** Hay 13 migraciones nuevas: `backend` 0011–0017 (7) y `subvencion` 0006–0011 (6).
   - Cambian los valores de estado (`aprobada` → `admisible`, etc.).
   - Ligan cada formulario a su postulación (`subvencion/0008` crea una postulación para los formularios sin una).
   - Eliminan de los formularios las columnas `user`, `concurso`, `estado`, `fecha_envio` y las de evaluación (`subvencion/0009`).
   - Reparan datos inconsistentes (`backend/0016`): asignan folio y evaluador "Sistema". Esta migración no tiene reversa.
   - **El rollback por migraciones pierde información** (el estado propio de cada formulario, lo que reparó la 0016). Antes de desplegar hay que tomar un punto con `scripts/backup.sh`, para poder volver con `restore.sh`.
   - Conviene ensayar `migrate` sobre una copia de la base de producción y revisar el reporte que imprimen 0008, 0011 y 0016.
2. **Backend y frontend deben desplegarse juntos.** Cambió el contrato de la API: nombres de acción en `evaluate`, la postulación debe existir antes de enviarla, nombres de estados, claves de estadísticas. Un frontend antiguo en caché fallaría. `deploy.sh` reconstruye las dos imágenes; hay que confirmarlo en el servidor.
3. **Nueva dependencia `jsonschema==4.26.0`.** Hay que reconstruir la imagen del backend (no basta con reiniciarla).
4. **Formularios con datos fuera de esquema.** La migración `subvencion/0011` solo *reporta* los formularios existentes que no cumplen el esquema; no los modifica. Esos formularios fallarán con 400 la próxima vez que el postulante los guarde, hasta que corrija los campos señalados. Hay que revisar el reporte en producción.
5. **`PROTECT` en las FK.** Ya no se pueden borrar usuarios ni concursos que tengan postulaciones, ni postulaciones que no sean borradores vacíos. Es el comportamiento buscado, pero cambia lo que permite el admin de Django.
6. **Respaldos.**
   - `backup.sh` cambia de formato y pasa a `backups/puntos/`.
   - `restaurar.sh` desaparece. Los respaldos antiguos (`backups/db/*.sql.gz`) solo restauran la base, con `restore.sh <archivo>.sql.gz`.
   - El contenedor de copia de MinIO ahora corre con el usuario que ejecuta el cron. Hay que revisar el primer respaldo después del despliegue.
7. **Archivos.**
   - Las subidas nuevas tienen nombre único; los archivos antiguos se siguen leyendo igual.
   - Puede haber archivos sin referencia de antes (en la base local de desarrollo había 167). Hay que correr `verificar_integridad` sin `--purgar` y revisar el reporte antes de purgar.
8. **API para otros clientes.** Marcar un formulario como enviado exige reenviar todos los pasos en la misma petición, como hace el frontend. Un cliente que solo mande `estado=enviada` recibe 400 ("Falta este paso").
9. **Anulación.** No está permitida desde `en_revision`, y presionar "Iniciar revisión" en una postulación `enviada` la pasa a `en_revision`. En la práctica, el Inspector-Jefe solo puede anular antes de que alguien la abra. Desde el PR #43 tampoco se anula durante una subsanación: si no se corrige, vence sola a los 15 días. Es una decisión tomada.
10. **Rama `feature/preverificacion-ia`** (solo local). Se escribió sobre el modelo antiguo y tendrá conflictos con estos cambios al retomarla.
11. **Concursos cerrados.** Nadie puede reabrirlos desde el panel ni por la API. Es una decisión tomada, también para el Inspector-Jefe. Una subsanación sí puede continuar en un concurso cancelado o finalizado.
12. **Avisos del CI que no bloquean y ya existían:** la deprecación de Node 20 en las actions y los warnings de `react-hooks/exhaustive-deps` en el lint del frontend.

---

## J. Cambios posteriores (PR #43)

**Modelo**
- **Migraciones 0019 y 0020:** agregan `archivado`, `fecha_archivado` y `archivado_por` a `Concurso`, y `archivada`, `fecha_archivado` y `archivado_por` a `Postulacion`. Solo agregan campos con valores por defecto y no tocan datos.
- `Postulacion.en_historial`: es verdadero si la postulación está archivada sola o junto con su concurso.
- `Postulacion.vencida_por_plazo`: es verdadero si es `no_admisible` por origen `sistema_vencimiento`. La lista de la API lo anota con `Exists`, así que no agrega consultas.
- `ANULABLES` = {`borrador`, `enviada`}. Se quitó la transición `requiere_subsanacion → anulada`.

**Reglas de archivo**
- **Concurso:** se archiva si está `finalizado` o `cancelado` y ninguna de sus postulaciones enviadas está sin resultado. Si no se puede, `error_archivar` dice por qué y `postulaciones_sin_resultado` cuántas faltan.
- **Postulación:** se archiva sola solo si su estado es final. Una postulación archivada junto con su concurso se desarchiva desarchivando el concurso (409).
- Archivar y desarchivar: solo Inspector Jefe y superadmin.

**Endpoints nuevos**

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `POST /api/concursos/{id}/archivar/`, `/desarchivar/` | Inspector Jefe, superadmin | Archiva o desarchiva el concurso |
| `GET /api/concursos/?archivado=true\|false` | Personal | Filtra por archivo |
| `POST /api/postulaciones/{id}/archivar/`, `/desarchivar/` | Inspector Jefe, superadmin | Archiva o desarchiva una postulación con resultado final |
| `GET /api/postulaciones/?archivada=true&anio=2026` | Personal / postulante (las suyas) | Historial por año; la respuesta agrega `anios` |
| `GET /api/auth/inspectors/{id}/postulaciones/?decision=` | Inspector Jefe, superadmin | Postulaciones que atendió un revisor, filtradas por lo que hizo |
| `POST /api/demo/vencer-subsanacion/` `{folio?}` | Inspector Jefe, superadmin | Solo con `DEMO_SIMULACIONES=True` (si no, 404): retrocede 16 días la subsanación, manteniendo el historial en orden, y corre `expire_subsanaciones` |

**Otros**
- El motivo del vencimiento es un texto en lenguaje normal: "No admisible por plazo vencido: no se enviaron las correcciones dentro de los 15 días…". Se guarda en el historial; `comentarios_admin` agrega además las correcciones que se habían pedido. El correo lleva el asunto "Postulación no admisible por plazo vencido".
- `expire_subsanaciones` escribe su salida en español.
- F-2.A: `entidad_decreto` es una lista cerrada (`ENTIDADES_DECRETO` en `subvencion/reglas.py`), validada al enviar.
- Frontend:
  - un solo sistema de botones (`.btn` con las variantes `-primario`, `-secundario`, `-peligro`, `-exito`, `-archivar`, `-continuar` y `-enlace`) y de pestañas (`.pestanas` y `.pestana`), en `src/index.css`;
  - se quitó el CDN de Flowbite.

## K. Inicio y bloqueo de la revisión

- La postulación pasa de `enviada` a `en_revision` cuando el revisor presiona "Iniciar revisión" y confirma el aviso del cronómetro, no al abrir la postulación. Así el tiempo de revisión se mide desde que de verdad empieza a revisar.
- Antes de iniciarla, un revisor no puede leer los formularios: `GET /api/subvencion/form2a|form2b/{id}/` responde 403 ("Inicia la revisión…") mientras la postulación está `enviada`. El Inspector Jefe y el superadmin sí pueden.
- Cronómetro: la API entrega `revision_iniciada_en` (fecha del último cambio a `en_revision`) y `revision_segundos` (segundos transcurridos, calculados por el servidor), ambos `null` fuera de `en_revision`. El frontend cuenta desde ahí, así que la hora del computador del revisor no influye.
- El revisor que inició la revisión queda asignado: es el `usuario` del último cambio a `en_revision` en `HistorialEstado`, así que no hay campo nuevo ni migración.
  - La API lo entrega en `revisor_en_curso_id` y `revisor_en_curso_nombre`.
  - Mientras siga `en_revision`, `cambiar_estado` rechaza con 403 las decisiones de cualquier otro revisor.
  - El Inspector Jefe y el superadmin nunca quedan bloqueados.
- Si el postulante reenvía tras una subsanación, la postulación vuelve a `enviada` y la toma quien presione primero "Iniciar revisión"; esa segunda revisión se mide por separado.

## L. Perfil del revisor: filtros y tiempos de revisión

- Las listas del perfil (postulaciones que atendió y movimientos) se filtran en el servidor, para encontrar una postulación de años atrás aunque el revisor tenga cientos:
  - `?folio=` (parte del folio) y `?postulante=` (institución, nombre, RUT o correo);
  - `?concurso=` (id) y `?anio=`;
  - `?fecha_desde=` y `?fecha_hasta=` (AAAA-MM-DD; días locales de la acción del revisor). Una fecha mal escrita responde 400.
  - Se combinan con `?decision=` (las tarjetas). El perfil entrega en `opciones_filtro` los concursos y años en que trabajó, para los selectores.
- `tiempos` del perfil: revisiones medidas, promedio, última, más rápida, y el promedio de las últimas 5 contra las anteriores (la tendencia: "Mejorando", "Estable" o "Más lentas"). Cada fila de postulaciones trae `tiempo_revision_segundos` (su última revisión de esa postulación).
- El tiempo de una revisión va de "Iniciar revisión" a la decisión y se cuenta para quien decide. `backend/analytics.revisiones_medidas` lo calcula para el perfil y para el panel analítico.

## M. Registro de postulantes

- RUT (o pasaporte) y correo no se repiten. Se comparan sin importar mayúsculas, y el correo se guarda en minúsculas. Si se repiten, el registro responde con un mensaje claro bajo el campo: "Ya existe una cuenta con este correo electrónico / RUT / pasaporte. Si es tuya, inicia sesión o recupera tu contraseña." Antes salía el mensaje automático de Django, "Ya existe custom user con este email."
- El modelo se llama "usuario" en los mensajes de Django (`verbose_name`, migración `users/0006`).
- El registro devuelve todos los errores a la vez, uno por campo (`errors`). También valida el RUT con su dígito verificador, nombres solo con letras, un pasaporte de 8 o 9 letras o números y la contraseña con las mismas reglas que el resto del sistema. Si dos registros con los mismos datos llegan al mismo tiempo, la base rechaza el segundo con el mismo mensaje.
- `GET /api/auth/register/disponibilidad/` avisa mientras se llena el formulario. Solo dice si el dato está libre: es lo mismo que ya revela el registro, y tiene un límite de 30 consultas por minuto por IP.
- Pantalla de registro: el RUT se escribe solo con números y el dígito verificador se calcula y se muestra al lado. Se agregan la confirmación del correo, los errores bajo cada campo, la revisión de disponibilidad del RUT y el correo con enlaces a "Iniciar sesión" y "Recuperar contraseña", y los requisitos de la contraseña en vivo.

## N. Correos al postulante y comprobante de envío

**Requisitos que cubre:**
- correo al enviar, con el nuevo estado;
- correo cada vez que se pide una subsanación, con el nuevo estado;
- correo con el resultado de admisibilidad cuando se define, también el automático por plazo vencido;
- comprobante de envío al correo registrado;
- tolerancia a fallas del servidor de correo: el cambio de estado se registra igual.

**Cola transaccional (outbox).**
- `cambiar_estado()` escribe, en la misma transacción que el estado y el historial, una fila `NotificacionCorreo` por destinatario, con asunto y cuerpo ya redactados (`backend/notificaciones.py`).
- Si el cambio se guarda, sus correos se guardan con él; si se revierte, no queda ninguno.
- Redactar el correo corre en un *savepoint*: si falla, se registra el error en una fila `fallido` y el cambio de estado se guarda igual.
- `backend/correo.py` los envía después del commit:
  - sin Docker, apenas termina la acción (`CORREO_ENVIO_INMEDIATO=True`);
  - en Docker, el `scheduler` cada `CORREO_INTERVALO_SEGUNDOS` (60), así ninguna petición espera al servidor de correo.

**Entrega.**
- Cada fila se reclama con un `UPDATE` condicional que gana un solo proceso, con un arriendo de 5 minutos (`bloqueado_hasta`). No queda una transacción abierta mientras se habla con el servidor.
- Si un proceso muere a mitad del envío, otro retoma la fila al vencer el arriendo. La entrega es "al menos una vez": un `Message-ID` estable por fila permite agrupar el raro duplicado.
- Errores permanentes (`fallido` de inmediato): dirección inválida, o un rechazo 5xx cuyo código extendido (RFC 3463) habla de la dirección o del buzón (5.1.x; 5.2.x salvo 5.2.2, buzón lleno), o que no trae código extendido.
- Errores temporales (servidor caído, timeout, 4xx, contraseña, cuota diaria como el 5.4.5 de Gmail, bloqueo por política 5.7.x): se reintentan a los 1, 3, 9, 27… minutos, hasta 24 h entre intentos. Pasan a `fallido` tras `CORREO_MAX_INTENTOS` (10), unos 2,8 días.
- Si el error se repetiría con todos (el servidor no responde, o rechazó el mensaje por algo que no es el destinatario, como la cuota), el resto del lote espera la pasada siguiente sin gastar intentos.
- Los que nadie intentó enviar en `CORREO_ANTIGUEDAD_MAXIMA_DIAS` (5) días se descartan en vez de salir tarde, por ejemplo al restaurar un respaldo antiguo o tras tener el scheduler detenido.

**Contenido.**
- Cada correo lleva la línea `Estado: …` (la etiqueta del estado; "No admisible por plazo vencido" cuando lo decidió el sistema) y el enlace `FRONTEND_URL/postulacionmenu/<concurso>`.
- Asuntos: "Comprobante de envío", "Comprobante de reenvío", "Su postulación requiere subsanación", "Postulación admisible", "Postulación no admisible", "Postulación no admisible por plazo vencido" y "Postulación anulada", todos con " - Postulación <folio>".
- La subsanación nombra cada campo como en el formulario (`subvencion/etiquetas.py`, espejo de `camposFormularios.js`); una prueba exige una etiqueta para cada campo de los esquemas.

**Destinatarios.**
- La cuenta registrada recibe siempre su propio mensaje.
- El correo de la institución del F-2.A recibe otro, si es una dirección distinta y válida.
- Una dirección mala ya no puede hacer perder la copia de la cuenta.
- El F-2.A ahora valida su correo con `validate_email` de Django, el mismo control que se aplica antes de enviar.

**Comprobante como prueba.**
- Al enviar o reenviar, `ComprobanteEnvio` congela folio, concurso, institución, proyecto, monto, los dos formularios y las rutas de los archivos.
- El código de verificación son los primeros 16 caracteres del SHA-256 de ese registro.
- `verificar_comprobante FOLIO CODIGO` confirma que el código es de un envío de ese folio y que el registro no se modificó.
- Los archivos que cita un comprobante no se borran al reemplazarlos en una subsanación, y `verificar_integridad` los cuenta como referenciados.

**Infraestructura.**
- El `scheduler` se une a la red `publica` (salida a internet para SMTP, sin puertos publicados) y usa `init: true`.
- Su proceso es `manage.py tareas_programadas`, que reemplaza al antiguo bucle de shell.
- Antes, el correo automático de plazo vencido nunca salía en Docker: el scheduler estaba solo en la red interna, sin ruta al servidor de correo.

**Pantallas.**
- Al enviar, el diálogo muestra el folio y el correo donde se envió el comprobante.
- La pantalla del revisor ya no afirma "se notificó al postulante" sin saberlo: muestra el estado real del correo (`correo_postulante` en la API).
- Un enlace de un correo abierto sin sesión vuelve a su página después de iniciar sesión.

**Fuera de alcance:** el correo de recuperación de contraseña se sigue enviando dentro de la petición. Su enlace lleva un token válido por dos horas, que no debe quedar guardado en una tabla ni en los respaldos.

## O. Seguridad: diálogos, bloqueo de inicio de sesión y auditoría de cuentas

**Mensajes de la API como texto.** `Swal.fire(título, html, icono)` interpreta el segundo argumento como HTML. Los diálogos que mostraban un error de la API (o un dato del concurso) usan ahora `Swal.fire({ title, text, icon })`. La regla `no-restricted-syntax` de `eslint.config.js` rechaza un segundo argumento que no sea un texto fijo.

**Bloqueo por cuenta** (`users/bloqueo.py`).
- Se suma al límite por IP (10 por minuto): tras `LOGIN_MAX_INTENTOS` (5) fallos con un mismo RUT o correo en `LOGIN_BLOQUEO_MINUTOS` (15), ese identificador queda bloqueado 15 minutos desde cualquier IP, aunque la contraseña sea correcta. Responde 429 con `Retry-After`.
- Un ingreso correcto borra el conteo. Un identificador inexistente se cuenta y se bloquea igual, para no revelar qué cuentas existen.
- Los conteos viven en la caché compartida (base de datos), la misma para todos los workers.
- Aplica al login de postulantes (`/api/auth/token/`) y al de funcionarios (`/api/auth/admin/login/`).

**Auditoría de cuentas de personal** (`users/auditoria.py`, tabla A.10).
- Registra la creación (panel y `create_users.py`) y cada vez que se deshabilita o activa una cuenta (panel y admin de Django), en la misma transacción que el cambio.
- Se consulta en el admin de Django (`/gestion-interna-muni/`, "Registro de cuentas de personal"), en solo lectura: no se pueden agregar, editar ni borrar filas.

## P. Formularios: qué acepta cada campo y RUT con su dígito verificador

**Caracteres por campo** (`utils/formHelpers.js`, aplicados mientras se escribe).
- "1. Nombre de la Institución": letras, y números solo para «N°» (`soloNombreInstitucion`, por ejemplo "Junta de Vecinos N° 12"). El cuadro "Ej: Registro Civil" del ítem 10: solo letras (`soloLetras`).
- Domicilios (F-2.A, pasos 1, 2 y 6): letras, números, N° y la puntuación de una dirección, apóstrofo incluido, como en "Av. O'Higgins 1234" (`soloDireccion`).
- Texto libre de los dos formularios (objetivos, descripciones, justificaciones, detalle del presupuesto): queda todo lo que se puede escribir (¿? ¡! % $ " / &). Solo se quitan los caracteres de control invisibles que puede traer un texto pegado (`textoLibre`).
- Antes había tres reglas para el texto libre. Dos borraban en silencio "%", "?", "/" y las comillas, y cambiaban el sentido del texto ("40%" quedaba "40").
- Se elimina `sanitizeText`: parecía una protección contra XSS, pero la pantalla ya escapa lo que muestra (React) y la API puede llamarse sin pasar por el navegador.
- Los largos de pantalla son los del esquema:
  - 5.000 caracteres, con contador, en "8. Objetivos estatutarios".
  - 255 en el nombre de la institución, el emisor del certificado y los domicilios; 254 en los correos; 150 en el nombre del representante; 100 en la comuna actual.
  - 9 dígitos en la cantidad del presupuesto y 15 en los montos y el precio unitario.

**RUT con su dígito verificador** (`components/forms/CampoRut.jsx`).
- RUT de la institución, RUT del representante legal y cédulas de la directiva.
- El postulante escribe el número y el dígito verificador (0-9 o K). Antes el dígito se calculaba solo: un número mal tipeado quedaba como un RUT "válido" de otra persona.
- El campo avisa apenas el dígito no corresponde. Escribir sobre el dígito lo reemplaza, y pegar un RUT completo ("12.345.678-5") llena los dos cuadros.
- Lo mismo en la pantalla de registro de postulantes, con su propio diseño: el mensaje cambia apenas se escribe el dígito, y la revisión de disponibilidad del RUT espera un RUT completo con su dígito correcto. El servidor ya validaba el dígito; ahora también lo escribe el postulante, y un error de tipeo ya no crea la cuenta con el RUT de otra persona.
- Lo mismo al crear la cuenta de un funcionario (revisor o Inspector Jefe). `create_inspector` valida el dígito y guarda el RUT como el registro de postulantes ("12345678K"). También guarda el correo en minúsculas y compara correos y RUT sin distinguir mayúsculas: "Ana@muni.cl" y "ana@muni.cl" ya no pueden ser dos cuentas.

**Correos.**
- `isValidEmail` aplica la misma regla que el servidor (el `EmailValidator` de Django 5.2): una dirección como "a,b@c.cl" se detecta en el paso, y no recién al enviar.
- El correo del representante legal (paso 2) ahora también se valida en el servidor.

**Servidor** (`subvencion/reglas.py`, al enviar el F-2.A).
- El nombre de la institución y el emisor del certificado se aceptan con los mismos caracteres que en pantalla.
- Las cédulas de la directiva deben tener el dígito verificador correcto.
- El correo del representante legal debe ser válido.

**Subsanación.**
- Estas reglas no existían cuando se enviaron los formularios anteriores. Un valor antiguo en un campo que el revisor no marcó no se puede cambiar, así que no puede impedir el reenvío.
- La pantalla (`utils/subsanacion.js`) y el servidor (`subsanacion.campo_editable`) saltan las reglas nuevas en los campos bloqueados.
- Si el revisor marca el campo, hay que corregirlo.

**Historial de proyectos** (F-2.A, paso 5): el "Sitio web publicación rendición" pasa a ser opcional. No todas las organizaciones publican sus rendiciones en internet.

**Guardar borrador** vuelve al menú de la postulación (`/postulacionmenu/<concurso>`), en vez de a la lista de postulaciones.

## Q. Revisión general de consistencia

**Documentos del F-2.A, paso 6** (`constants/documentosForm2A.js`, `reglas.py`).
- Cada documento muestra su texto completo, según el formulario oficial. Antes se cortaba con "...".
- Obligatorios: 1 RUT, 2 cédula, 3 domicilio, 4 certificado de vigencia (doc14), 5 Registro de la Ley 19.862 (doc4), 8 instrumento bancario (doc7) y 9 estatutos (doc8).
- "6. Rendiciones" (doc5) es obligatorio solo si en el paso 5 la organización dice que ha participado en programas anteriores. Si responde "No", el documento queda bloqueado ("No corresponde"), igual que "7. Constancia de publicación".
- Opcionales: 7 constancia de publicación (doc6) y 10 antecedentes varios (doc13). El 10 era obligatorio, aunque su texto dice "que la organización estime pertinentes".
- "8. Instrumento bancario" vuelve a ser obligatorio: en junio de 2026 dejó de exigirse sin quedar marcado como opcional. Respalda la cuenta bancaria del paso 1.
- "9. Estatutos" se exige a todas las organizaciones. El formulario oficial exime a las regidas por la Ley 19.418 (juntas de vecinos y otras organizaciones comunitarias) y a las que ya entregaron sus estatutos vigentes en una postulación anterior, pero se decidió mantenerlo simple (11-12-2026).
- Responder "No" en el paso 5 borra los documentos 6 y 7 ya subidos, con aviso previo.

**Inicio de sesión con pasaporte** (`login.jsx`). La pantalla tiene el mismo selector RUT / Pasaporte que el registro. Antes solo aceptaba números y K, y quien se registró con pasaporte no podía entrar.

**Concursos fuera de plazo.**
- La lista del postulante muestra solo los concursos que reciben postulaciones: activos y dentro de sus fechas (`Concurso.recibe_postulaciones`, nuevo campo de la API).
- Un borrador de un concurso cerrado se puede ver, pero ya no ofrece "Continuar" ni "Enviar": el servidor lo rechazaba.
- El panel del Inspector Jefe marca los concursos activos fuera de fecha ("plazo cerrado" o "aún no abre").

**Una postulación por organización** (`Postulacion.enviada_de_la_organizacion`, `_error_envio`).
- Cada organización (el RUT de la institución, F-2.A paso 1) envía una sola postulación por concurso. Antes solo se impedía que una misma cuenta postulara dos veces: dos personas de la misma organización, cada una con su cuenta, podían enviar dos postulaciones.
- Se avisa al completar el F-2.A, para no llenar el F-2.B en vano, y se revisa otra vez al enviar. El envío bloquea el concurso un instante, así que dos envíos simultáneos no pasan ambos.
- No bloquean un borrador de otra cuenta ni una postulación anulada.
- El reenvío de una subsanación solo se revisa si el revisor marcó el RUT: dos postulaciones enviadas antes de esta regla se pueden seguir corrigiendo.

**Analítica.**
- El detalle de cada estado del gráfico usa los mismos filtros que el gráfico (`/api/analytics/postulaciones/`). Muestra el folio, la fecha de envío y la institución, y "Ver Ficha" abre la revisión.
- Las tasas de admisibilidad son del total evaluado, como dice su tarjeta. El índice de errores cuenta las postulaciones recibidas que tuvieron al menos una subsanación, también las ya corregidas.
- El centro del gráfico suma sus porciones.
- Los meses del gráfico están en español ("Dic 2026").
- CSV y Excel muestran las fechas en hora de Chile y el RUT como en pantalla. El CSV abre bien en Excel (con BOM).

**RUT.** Se muestra siempre como "76.354.771-K" (`formatearRut`, `backend/rut.py`). Las búsquedas lo encuentran con o sin puntos y guion.

**Folio.** El mes del folio es el de Chile: un envío el 31 de diciembre a las 22:30 tiene folio de diciembre.

**F-2.A.**
- Paso 1: la numeración ya no salta del 4 al 6. Las fechas del certificado y del decreto no pueden ser posteriores a hoy. El límite de 180 días del certificado se cuenta por días, igual que el servidor.
- Paso 2: la comuna del representante legal es siempre Arica. Se muestra fija, como antes, y ahora se guarda: el servidor guarda "Arica" aunque llegue otra. Antes no se guardaba.
- El servidor también revisa las reglas que antes solo revisaba la pantalla:
  - hasta 3 áreas de destino;
  - hasta 6 meses en el programa de caja;
  - proyectos anteriores de los últimos 3 años, con fechas del mismo año.

**F-2.B.** El servidor revisa los mismos largos mínimos y límites que la pantalla: título, diagnóstico, objetivos, beneficiarios, justificación de los criterios, actividades (el término no puede ser anterior al inicio), plan de difusión y resultados. La primera sección se numera "1." como las demás, con subítems 1.1 y 1.2.

**Subsanación.**
- Como en la sección P, las reglas nuevas se saltan en los campos que el revisor no marcó.
- La antigüedad del certificado también se salta cuando el certificado está bloqueado. Antes, un certificado válido al enviar podía vencer durante la revisión, y el postulante no podía reenviar ni corregirlo.

**Mi cuenta.**
- El nuevo correo se escribe dos veces y se valida como en el registro.
- El segundo apellido es obligatorio.
- En el servidor, los nombres solo aceptan letras.
- Si algo falla, no se guarda nada a medias.

**Funcionarios.**
- El acceso de funcionarios tiene "¿Olvidó su contraseña?". El enlace del correo y la página de la nueva contraseña llevan de vuelta a `/admin`.
- El error de inicio de sesión habla de correo, no de RUT.

**Otros.**
- Los formularios muestran el año del concurso, no el de hoy.
- "Guardar borrador" muestra el motivo cuando el servidor rechaza el guardado (F-2.A y F-2.B).
- La revisión se titula con el folio.
- Los concursos tienen el campo "Fondo" (opcional) en crear y editar. Se muestra a los postulantes.
- Tono: el portal del postulante tutea; los formularios y las pantallas de funcionarios usan "usted". Los mensajes compartidos usan un tono neutro ("Se puede volver a intentar en…").
- Se elimina `DocumentoAdjuntoSerializer`, que no se usaba y tenía otras reglas de archivos (5 MB, Word).
- El relleno de prueba (`__fillF2A` / `__fillF2B`, solo en desarrollo) usa datos que el servidor acepta.
- Las reglas de contraseña salen de una sola lista (`REQUISITOS_PASSWORD`).

