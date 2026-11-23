"""
Fills the columns promoted from the forms' JSON (Postulacion.rut_institucion,
nombre_institucion, titulo_proyecto, monto_solicitado), sets schema_version=1
and REPORTS the forms whose JSON doesn't follow the v1 schemas (types,
catalogs, unknown keys). Nothing is deleted or rewritten in the JSON.

The normalization rules are written out here on purpose instead of importing
subvencion.columnas: a migration must keep working if that module changes.
The v1 schema files are immutable by design (a change means a v2 folder).
"""
import json
import re
from pathlib import Path

from django.db import migrations

ESQUEMAS = Path(__file__).resolve().parent.parent / 'schemas'
PASOS = {'form2a': 6, 'form2b': 7}
MAX_DETALLE = 10


def _rut(valor):
    limpio = re.sub(r'[^0-9kK-]', '', str(valor or '')).upper()
    if limpio and '-' not in limpio and len(limpio) > 1:
        limpio = f'{limpio[:-1]}-{limpio[-1]}'
    return limpio[:12]


def _monto(valor):
    digitos = re.sub(r'[^0-9]', '', str(valor or ''))
    return int(digitos) if digitos else None


def _validadores(form_key):
    from jsonschema import Draft202012Validator
    return {
        f'paso{n}': Draft202012Validator(json.loads(
            (ESQUEMAS / f'{form_key}_v1' / f'paso{n}.json').read_text(encoding='utf-8')))
        for n in range(1, PASOS[form_key] + 1)
    }


def _primer_error(validadores, form):
    """First structural error of a form (mandatory fields aren't checked: drafts may be incomplete)."""
    for paso, validador in validadores.items():
        datos = getattr(form, f'{paso}_data')
        for error in validador.iter_errors(datos if isinstance(datos, dict) else {}):
            if error.validator == 'required':
                continue
            ruta = '.'.join(str(p) for p in error.absolute_path)
            return f'{paso}{"." + ruta if ruta else ""}: {error.message[:120]}'
    return None


def rellenar(apps, schema_editor):
    Postulacion = apps.get_model('backend', 'Postulacion')
    reporte = {}
    for form_key, model_name in (('form2a', 'Form2ASubmission'), ('form2b', 'Form2BSubmission')):
        Form = apps.get_model('subvencion', model_name)
        validadores = _validadores(form_key)
        invalidos = []
        total = 0
        for form in Form.objects.all().iterator():
            total += 1
            if form_key == 'form2a':
                paso1 = form.paso1_data or {}
                campos = {
                    'rut_institucion': _rut(paso1.get('rut')),
                    'nombre_institucion': str(paso1.get('institucion') or '').strip()[:255],
                    'monto_solicitado': _monto((form.paso4_data or {}).get('monto_total')),
                }
            else:
                campos = {'titulo_proyecto': str((form.paso1_data or {}).get('titulo') or '').strip()[:300]}
            # update() keeps fecha_actualizacion (auto_now) untouched
            Postulacion.objects.filter(pk=form.postulacion_id).update(**campos)
            error = _primer_error(validadores, form)
            if error:
                invalidos.append((form.id, form.postulacion_id, error))
        Form.objects.update(schema_version=1)
        reporte[model_name] = (total, invalidos)

    if any(total for total, _ in reporte.values()):
        print()
        for model_name, (total, invalidos) in reporte.items():
            print(f'  {model_name}: {total} formularios, {len(invalidos)} no cumplen el esquema v1 (no se modificaron).')
            for form_id, postulacion_id, error in invalidos[:MAX_DETALLE]:
                print(f'    - id {form_id} (postulación {postulacion_id}): {error}')
            if len(invalidos) > MAX_DETALLE:
                print(f'    ... y {len(invalidos) - MAX_DETALLE} más')


def vaciar(apps, schema_editor):
    Postulacion = apps.get_model('backend', 'Postulacion')
    Postulacion.objects.update(rut_institucion='', nombre_institucion='', titulo_proyecto='', monto_solicitado=None)


class Migration(migrations.Migration):

    dependencies = [
        ('backend', '0015_columnas_promovidas'),
        ('subvencion', '0010_schema_version'),
    ]

    operations = [
        migrations.RunPython(rellenar, vaciar),
    ]
