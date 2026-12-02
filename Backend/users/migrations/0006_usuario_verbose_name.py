from django.db import migrations


class Migration(migrations.Migration):
    """Django names the model "usuario" in its own messages (not "custom user")."""

    dependencies = [
        ('users', '0005_customuser_must_change_password'),
    ]

    operations = [
        migrations.AlterModelOptions(
            name='customuser',
            options={'verbose_name': 'usuario', 'verbose_name_plural': 'usuarios'},
        ),
    ]
