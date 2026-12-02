"""
The F-2.A phones (institución, directiva, representante legal) are stored as
the 8 digits after "+56 9" ('12345678') instead of '+56 9 1234 5678'. This
rewrites the ones already saved. Values that aren't a Chilean mobile (old
landlines) are left as they were: the applicant fixes them if the form is
edited again.

The rule is written out here on purpose instead of importing subvencion.reglas:
a migration must keep working if that module changes.
"""
import re

from django.db import migrations


def _celular(valor):
    digitos = re.sub(r'[^0-9]', '', str(valor or ''))
    if len(digitos) == 11 and digitos.startswith('569'):
        digitos = digitos[3:]
    elif len(digitos) == 9 and digitos.startswith('9'):
        digitos = digitos[1:]
    return digitos if re.fullmatch(r'\d{8}', digitos) else None


def _normalizar(fila):
    if isinstance(fila, dict) and fila.get('telefono'):
        nuevo = _celular(fila['telefono'])
        if nuevo and nuevo != fila['telefono']:
            fila['telefono'] = nuevo
            return True
    return False


def telefonos_a_8_digitos(apps, schema_editor):
    Form2ASubmission = apps.get_model('subvencion', 'Form2ASubmission')
    for form in Form2ASubmission.objects.all().iterator():
        cambio = _normalizar(form.paso1_data)
        directiva = form.paso1_data.get('directiva') if isinstance(form.paso1_data, dict) else None
        for miembro in directiva if isinstance(directiva, list) else []:
            cambio = _normalizar(miembro) or cambio
        cambio = _normalizar(form.paso2_data) or cambio
        if cambio:
            Form2ASubmission.objects.filter(pk=form.pk).update(
                paso1_data=form.paso1_data, paso2_data=form.paso2_data)


class Migration(migrations.Migration):

    dependencies = [
        ('subvencion', '0011_rellenar_columnas_y_validar_esquema'),
    ]

    operations = [
        migrations.RunPython(telefonos_a_8_digitos, migrations.RunPython.noop),
    ]
