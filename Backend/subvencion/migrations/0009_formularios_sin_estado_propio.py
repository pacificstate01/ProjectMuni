"""
Step 3/3: the postulacion link becomes mandatory and the fields that now live
in Postulacion are removed (user, concurso, estado, fecha_envio and the unused
evaluation fields).
"""
import django.db.models.deletion
from django.db import migrations, models


def _quitar(model_name):
    return [
        migrations.RemoveField(model_name=model_name, name=campo)
        for campo in ('user', 'concurso', 'estado', 'fecha_envio',
                      'comentarios_evaluacion', 'evaluado_por', 'fecha_evaluacion')
    ]


class Migration(migrations.Migration):

    dependencies = [
        ('subvencion', '0008_enlazar_formularios_postulacion'),
    ]

    operations = [
        migrations.AlterField(
            model_name='form2asubmission',
            name='postulacion',
            field=models.OneToOneField(on_delete=django.db.models.deletion.PROTECT,
                                       related_name='form2a', to='backend.postulacion'),
        ),
        migrations.AlterField(
            model_name='form2bsubmission',
            name='postulacion',
            field=models.OneToOneField(on_delete=django.db.models.deletion.PROTECT,
                                       related_name='form2b', to='backend.postulacion'),
        ),
        migrations.AlterUniqueTogether(name='form2asubmission', unique_together=set()),
        migrations.AlterUniqueTogether(name='form2bsubmission', unique_together=set()),
        *_quitar('form2asubmission'),
        *_quitar('form2bsubmission'),
    ]
