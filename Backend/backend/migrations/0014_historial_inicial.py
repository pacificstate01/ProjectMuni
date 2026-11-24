"""
Creates the initial HistorialEstado row of every existing postulación: its
current state, origin 'sistema', reason 'migración', dated at the
postulación's last update. Reverse removes exactly those rows.
"""
from django.db import migrations

MOTIVO = 'migración'


def crear(apps, schema_editor):
    Postulacion = apps.get_model('backend', 'Postulacion')
    HistorialEstado = apps.get_model('backend', 'HistorialEstado')
    sin_historial = Postulacion.objects.filter(historial__isnull=True).only('id', 'estado', 'fecha_actualizacion')
    filas = [
        HistorialEstado(
            postulacion_id=p.id, estado_anterior='', estado_nuevo=p.estado, usuario=None,
            fecha=p.fecha_actualizacion, motivo=MOTIVO, origen='sistema',
        )
        for p in sin_historial.iterator()
    ]
    HistorialEstado.objects.bulk_create(filas, batch_size=500)
    if filas:
        print(f'\n  Historial inicial creado para {len(filas)} postulaciones.')


def borrar(apps, schema_editor):
    HistorialEstado = apps.get_model('backend', 'HistorialEstado')
    HistorialEstado.objects.filter(origen='sistema', motivo=MOTIVO, estado_anterior='').delete()


class Migration(migrations.Migration):

    dependencies = [
        ('backend', '0013_historialestado'),
    ]

    operations = [
        migrations.RunPython(crear, borrar),
    ]
