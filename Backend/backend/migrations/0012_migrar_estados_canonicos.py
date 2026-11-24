"""
Converts the stored states of postulaciones and of Form 2A / 2B to the
canonical names (backend/estados.py), and back on reverse.

The mapping is written out here on purpose instead of importing
backend.estados: a migration must keep working even if that module changes.
QuerySet.update() is used so fecha_actualizacion (auto_now) is preserved; the
analytics review-time metric depends on it.
"""
from django.db import migrations

ANTERIOR_A_CANONICO = {
    'revisando': 'en_revision',
    'subsanacion': 'requiere_subsanacion',
    'aprobada': 'admisible',
    'rechazada': 'no_admisible',
}
CANONICO_A_ANTERIOR = {nuevo: viejo for viejo, nuevo in ANTERIOR_A_CANONICO.items()}

MODELOS = (
    ('backend', 'Postulacion'),
    ('subvencion', 'Form2ASubmission'),
    ('subvencion', 'Form2BSubmission'),
)


def _convertir(apps, mapa):
    for app_label, model_name in MODELOS:
        model = apps.get_model(app_label, model_name)
        for origen, destino in mapa.items():
            model.objects.filter(estado=origen).update(estado=destino)


def adelante(apps, schema_editor):
    _convertir(apps, ANTERIOR_A_CANONICO)


def atras(apps, schema_editor):
    _convertir(apps, CANONICO_A_ANTERIOR)


class Migration(migrations.Migration):

    dependencies = [
        ('backend', '0011_estados_canonicos'),
        ('subvencion', '0006_estados_canonicos'),
    ]

    operations = [
        migrations.RunPython(adelante, atras),
    ]
