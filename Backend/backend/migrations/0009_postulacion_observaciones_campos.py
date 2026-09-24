from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('backend', '0008_remove_fondo_required'),
    ]

    operations = [
        migrations.AddField(
            model_name='postulacion',
            name='observaciones_campos',
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
