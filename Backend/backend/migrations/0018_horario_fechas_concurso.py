"""
The concurso form sent its dates as midnight UTC ("2027-02-22" -> 2027-02-22T00:00Z),
which in Chile is 21:00 of the day before: a concurso closed three hours early
and the panel showed the previous day. The form now sends the start of the
opening day and the end of the closing day in local time. This migration
moves the dates already stored at exactly midnight UTC to that meaning:

    fecha_apertura  D 00:00 UTC  ->  D 00:00:00 local
    fecha_cierre    D 00:00 UTC  ->  D 23:59:59 local

Other times (created by scripts or the Django admin) are left as they are.
The reverse puts local 00:00:00 / 23:59:59 back to midnight UTC of that day.
"""
from datetime import datetime, time, timezone as dt_timezone
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import migrations

INICIO, FIN = time(0, 0), time(23, 59, 59)


def _local():
    return ZoneInfo(settings.TIME_ZONE)


def a_hora_local(apps, schema_editor):
    Concurso = apps.get_model('backend', 'Concurso')
    tz = _local()
    corregidos = 0
    for c in Concurso.objects.all():
        cambios = {}
        for campo, hora in (('fecha_apertura', INICIO), ('fecha_cierre', FIN)):
            utc = getattr(c, campo).astimezone(dt_timezone.utc)
            if utc.time() == INICIO:
                cambios[campo] = datetime.combine(utc.date(), hora, tz)
        if cambios:
            Concurso.objects.filter(pk=c.pk).update(**cambios)
            corregidos += 1
    if corregidos:
        print(f'\n  Concursos con la hora de apertura/cierre corregida: {corregidos}')


def a_medianoche_utc(apps, schema_editor):
    Concurso = apps.get_model('backend', 'Concurso')
    tz = _local()
    for c in Concurso.objects.all():
        cambios = {}
        for campo, hora in (('fecha_apertura', INICIO), ('fecha_cierre', FIN)):
            local = getattr(c, campo).astimezone(tz)
            if local.time().replace(microsecond=0) == hora:
                cambios[campo] = datetime.combine(local.date(), INICIO, dt_timezone.utc)
        if cambios:
            Concurso.objects.filter(pk=c.pk).update(**cambios)


class Migration(migrations.Migration):

    dependencies = [
        ('backend', '0017_integridad_anulacion_indices'),
    ]

    operations = [
        migrations.RunPython(a_hora_local, a_medianoche_utc),
    ]
