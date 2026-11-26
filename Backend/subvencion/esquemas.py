"""
Versioned JSON Schemas for the pasoN_data of Form 2A / 2B.

Files: subvencion/schemas/<form_key>_v<version>/<paso>.json (JSON Schema 2020-12).
Every save validates types, catalogs, lengths and rejects unknown keys
(additionalProperties: false). Mandatory fields ("required" + non-empty) are
enforced only when the applicant marks the form as sent: a draft may be
incomplete. Business rules (RUT check digit, cash program = amount, ...) stay
in subvencion/reglas.py.

A published version is never edited: a change to the shape of the data means
a new folder (<form_key>_v2), bumping SCHEMA_VERSION_ACTUAL and registering a
step in MIGRACIONES so migrar_form() can bring old forms forward.
"""
import json
import re
from functools import lru_cache
from pathlib import Path

from jsonschema import Draft202012Validator

SCHEMA_VERSION_ACTUAL = 1
PASOS = {
    'form2a': ['paso1', 'paso2', 'paso3', 'paso4', 'paso5', 'paso6'],
    'form2b': ['paso1', 'paso2', 'paso3', 'paso4', 'paso5', 'paso6', 'paso7'],
}
CARPETA = Path(__file__).resolve().parent / 'schemas'
MAX_ERRORES_EN_DETALLE = 5


@lru_cache(maxsize=None)
def cargar(form_key, version, paso):
    ruta = CARPETA / f'{form_key}_v{version}' / f'{paso}.json'
    if not ruta.exists():
        raise ValueError(f'No existe el esquema {form_key} v{version} {paso}.')
    return json.loads(ruta.read_text(encoding='utf-8'))


@lru_cache(maxsize=None)
def _validador(form_key, version, paso):
    return Draft202012Validator(cargar(form_key, version, paso))


def _ruta(paso, partes):
    ruta = paso
    for parte in partes:
        ruta += f'[{parte}]' if isinstance(parte, int) else f'.{parte}'
    return ruta


def _claves_desconocidas(error):
    propiedades = error.schema.get('properties', {})
    patrones = error.schema.get('patternProperties', {})
    return [
        clave for clave in error.instance
        if clave not in propiedades and not any(re.search(p, clave) for p in patrones)
    ]


def _mensaje(error):
    v = error.validator_value
    return {
        'type': 'Tipo de dato inválido.',
        'enum': 'Valor no permitido.',
        'maxLength': f'Máximo {v} caracteres.',
        'maxItems': f'Máximo {v} elementos.',
        'pattern': 'Formato inválido.',
        'minimum': f'Debe ser mayor o igual a {v}.',
        'maximum': f'Debe ser menor o igual a {v}.',
        'minLength': f'Mínimo {v} caracteres.',
        'minItems': f'Mínimo {v} elementos.',
        'uniqueItems': 'Hay valores repetidos.',
        # jsonschema writes the rest of its messages in English
    }.get(error.validator, 'Valor inválido.')


def _vacio(valor):
    return valor is None or (isinstance(valor, str) and not valor.strip()) or valor in ([], {})


def errores_paso(form_key, paso, datos, completo=False, version=SCHEMA_VERSION_ACTUAL):
    """
    Returns {"paso1.correo": "mensaje", ...} (empty if valid). `completo` also
    enforces the step's mandatory fields (required and non-empty).
    """
    errores = {}
    if not isinstance(datos, dict):
        return {paso: 'Debe ser un objeto.'}
    for error in _validador(form_key, version, paso).iter_errors(datos):
        if error.validator == 'required':
            continue  # handled below, only for complete forms
        if error.validator == 'additionalProperties':
            for clave in _claves_desconocidas(error):
                errores[_ruta(paso, [*error.absolute_path, clave])] = 'Campo no permitido.'
            continue
        errores.setdefault(_ruta(paso, error.absolute_path), _mensaje(error))
    if completo:
        for campo in cargar(form_key, version, paso).get('required', []):
            if _vacio(datos.get(campo)):
                errores.setdefault(_ruta(paso, [campo]), 'Campo obligatorio.')
    return errores


def errores_formulario(form_key, datos_por_paso, completo=False, version=SCHEMA_VERSION_ACTUAL):
    """
    Validates the pasoN_data present in `datos_por_paso` ({"paso1_data": {...}}).
    A complete form must also include every step.
    """
    errores = {}
    for paso in PASOS[form_key]:
        clave = f'{paso}_data'
        if clave in datos_por_paso:
            errores.update(errores_paso(form_key, paso, datos_por_paso[clave], completo, version))
        elif completo:
            errores[paso] = 'Falta este paso del formulario.'
    return errores


def resumen(errores):
    """One readable line for the frontend's error alert."""
    partes = [f'{ruta}: {mensaje}' for ruta, mensaje in list(errores.items())[:MAX_ERRORES_EN_DETALLE]]
    extra = len(errores) - MAX_ERRORES_EN_DETALLE
    if extra > 0:
        partes.append(f'y {extra} más')
    return 'Hay campos con errores. ' + '; '.join(partes)


# --- Version migrations ---
# {(form_key, version): function(form)} that rewrites the form's pasoN_data from
# `version` to `version + 1` in place. Empty while only v1 exists.
MIGRACIONES = {}


def migrar_v1_a_v1(form):
    """Example / identity step: v1 data is already v1. Documents the expected signature."""
    return form


def migrar_form(form, desde, hacia):
    """
    Brings `form` (Form2ASubmission / Form2BSubmission) from schema version
    `desde` to `hacia`, applying each registered step in order, and updates
    form.schema_version. Doesn't save. desde == hacia is a no-op that only
    checks the version exists (the 1 -> 1 example).
    """
    form_key = form.FORM_KEY
    if form.schema_version != desde:
        raise ValueError(f'El formulario está en la versión {form.schema_version}, no en la {desde}.')
    if hacia < desde:
        raise ValueError('No se puede migrar a una versión anterior.')
    if hacia > SCHEMA_VERSION_ACTUAL:
        raise ValueError(f'La versión {hacia} no existe (la actual es {SCHEMA_VERSION_ACTUAL}).')
    if desde == hacia:
        cargar(form_key, hacia, PASOS[form_key][0])  # the version must exist
        return migrar_v1_a_v1(form) if hacia == 1 else form
    for version in range(desde, hacia):
        paso = MIGRACIONES.get((form_key, version))
        if paso is None:
            raise ValueError(f'No hay migración registrada de {form_key} v{version} a v{version + 1}.')
        paso(form)
        form.schema_version = version + 1
    return form
