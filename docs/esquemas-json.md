# Esquemas JSON de los formularios F-2.A / F-2.B

Para quien mantenga el backend. Resume cómo se gobiernan los campos JSON (`pasoN_data`) de los formularios.

## Columnas promovidas

Los datos que se usan para buscar, filtrar o reportar se copian del JSON a columnas de `Postulacion`. Se actualizan en cada guardado del formulario (`subvencion/columnas.py`, llamado desde `FormularioSerializerBase`), no con triggers:

| Columna | Origen en el JSON |
|---|---|
| `rut_institucion` (normalizado `76354771-K`) | F-2.A `paso1.rut` |
| `nombre_institucion` | F-2.A `paso1.institucion` |
| `monto_solicitado` (pesos, entero) | F-2.A `paso4.monto_total` |
| `titulo_proyecto` | F-2.B `paso1.titulo` |

La búsqueda del listado (`?search=`), el admin, las exportaciones CSV/Excel y el ranking de instituciones en analytics usan estas columnas. **Nunca filtres por el JSON** si el dato ya está promovido. Si un dato nuevo pasa a usarse en filtros o reportes, promuévelo primero.

## Esquemas versionados

- Archivos: `Backend/subvencion/schemas/<form>_v<versión>/<paso>.json` (JSON Schema 2020-12), uno por paso.
- Cada formulario guarda su versión en `schema_version`. La versión vigente es `esquemas.SCHEMA_VERSION_ACTUAL`.
- **Cada guardado** valida tipos, catálogos y largos, y rechaza claves desconocidas (`additionalProperties: false`).
- **Al marcar el formulario como enviado**, además se exigen los campos `required`, que deben venir no vacíos.
- Los errores vuelven por campo: `{"detail": "...", "campos": {"paso1.correo": "Formato inválido."}}`.
- Las reglas de negocio siguen en `subvencion/reglas.py`: dígito verificador del RUT y de las cédulas de la directiva, caracteres del nombre de la institución y del emisor del certificado, correos, comuna del representante (se guarda siempre como Arica), fechas del certificado y del decreto, documentos del paso 6 (según el paso 5), programa de caja = monto y hasta 6 meses, hasta 3 áreas, proyectos anteriores, montos F-2.A/F-2.B, teléfonos y los largos mínimos del F-2.B. Por eso un borrador guardado antes de una regla nueva sigue cargando; la regla se exige al enviar.

Las claves de archivos que agrega el backend (`docN`, `servicios_file_N`, `remuneraciones_file_N`, `cotizacion_catN_fileN`) se aceptan por `patternProperties`.

## Cambiar la forma de los datos

Una versión publicada **no se edita**. Para cambiar la forma de los datos:

1. Copia la carpeta `form2b_v1` a `form2b_v2` y haz el cambio en la copia.
2. Sube `SCHEMA_VERSION_ACTUAL` a 2.
3. Registra el paso en `esquemas.MIGRACIONES[('form2b', 1)] = funcion`; la función reescribe `pasoN_data` de v1 a v2 en el mismo objeto.
4. Crea una migración de datos que recorra los formularios y llame a `esquemas.migrar_form(form, 1, 2)`.

**Excepción: ampliar un catálogo.** Agregar valores a un `enum` sí se hace en la misma versión, porque todo lo ya guardado sigue siendo válido. Así se agregaron las entidades del decreto en `form2a_v1/paso1.json`. En cambio, **quitar** valores obliga a pasar a una versión nueva. Por eso las listas cerradas del F-2.A no quitan opciones del esquema: se exigen al enviar en `subvencion/reglas.py`. Esas listas son `BANCOS_CMF`, `ENTIDADES_DECRETO` y los cargos de la directiva. El valor antiguo "Otro" sigue siendo válido en el esquema para los borradores guardados, pero no se puede enviar.

`migrar_form(form, 1, 1)` es el ejemplo de identidad. El test `test_migrar_form_mecanismo_de_versiones` muestra cómo se encadena un paso v1 → v2.

## Índices GIN

No se crearon. Después de promover las columnas, ninguna consulta filtra por contenido del JSON. Lo único que todavía lee el JSON es la distribución por banco y tipo de cuenta en analytics, que es una agregación (`GROUP BY` sobre `paso1_data->>'banco'`), y un índice GIN no acelera eso. Si esos datos pasan a usarse en filtros, conviene promoverlos a columnas en vez de indexar el JSON.
