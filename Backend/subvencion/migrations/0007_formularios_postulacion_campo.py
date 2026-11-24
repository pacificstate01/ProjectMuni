"""
Step 1/3 of linking Form 2A / 2B to their Postulacion (1:1).
Adds the (temporarily nullable) postulacion link and makes `user` nullable so
the later removal of user/concurso can be reversed.
"""
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('backend', '0012_migrar_estados_canonicos'),
        ('subvencion', '0006_estados_canonicos'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='form2asubmission',
            name='postulacion',
            field=models.OneToOneField(null=True, on_delete=django.db.models.deletion.PROTECT,
                                       related_name='form2a', to='backend.postulacion'),
        ),
        migrations.AddField(
            model_name='form2bsubmission',
            name='postulacion',
            field=models.OneToOneField(null=True, on_delete=django.db.models.deletion.PROTECT,
                                       related_name='form2b', to='backend.postulacion'),
        ),
        migrations.AlterField(
            model_name='form2asubmission',
            name='user',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.CASCADE,
                                    to=settings.AUTH_USER_MODEL),
        ),
        migrations.AlterField(
            model_name='form2bsubmission',
            name='user',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.CASCADE,
                                    to=settings.AUTH_USER_MODEL),
        ),
    ]
