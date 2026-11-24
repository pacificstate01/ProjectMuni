"""
Step 2/3: links every Form 2A / 2B to the Postulacion of the same
(user, concurso), creating a borrador postulación for orphan forms, and moves
the per-form state into the postulación:

- completion: in an editable postulación (borrador / requiere_subsanacion) a
  form is complete if it was sent (its estado was not borrador /
  requiere_subsanacion); in any other state the forms were locked, so complete.
- form.fecha_envio -> postulacion.formX_fecha_completado (if still empty).

QuerySet.update() is used so fecha_actualizacion (auto_now) is preserved.
State names are written out (not imported from backend.estados) on purpose.
"""
from django.db import migrations

EDITABLES = ('borrador', 'requiere_subsanacion')
FORMULARIOS = (('form2a', 'Form2ASubmission'), ('form2b', 'Form2BSubmission'))


def enlazar(apps, schema_editor):
    Postulacion = apps.get_model('backend', 'Postulacion')
    huerfanos = {}      # forms that had no postulación before this migration
    ajustados = {}
    creadas = set()     # postulaciones created here for orphan forms
    total = 0

    for key, model_name in FORMULARIOS:
        Form = apps.get_model('subvencion', model_name)
        sin_concurso = Form.objects.filter(concurso__isnull=True).count()
        if sin_concurso:
            raise RuntimeError(
                f'{model_name}: {sin_concurso} formularios sin concurso; no se pueden ligar a una postulación. '
                'Corrígelos antes de migrar.'
            )
        huerfanos[key] = 0
        ajustados[key] = 0

        for form in Form.objects.filter(postulacion__isnull=True).order_by('id'):
            total += 1
            postulacion = Postulacion.objects.filter(usuario_id=form.user_id, concurso_id=form.concurso_id).first()
            if postulacion is None:
                postulacion = Postulacion.objects.create(
                    usuario_id=form.user_id, concurso_id=form.concurso_id, estado='borrador',
                )
                creadas.add(postulacion.pk)
            if postulacion.pk in creadas:
                huerfanos[key] += 1

            if postulacion.estado in EDITABLES:
                completado = form.estado not in EDITABLES
            else:
                completado = True

            campos = {f'{key}_completado': completado}
            if getattr(postulacion, f'{key}_completado') != completado:
                ajustados[key] += 1
            if completado and not getattr(postulacion, f'{key}_fecha_completado'):
                campos[f'{key}_fecha_completado'] = form.fecha_envio or form.fecha_actualizacion
            Postulacion.objects.filter(pk=postulacion.pk).update(**campos)
            Form.objects.filter(pk=form.pk).update(postulacion=postulacion)

    if total:
        print(
            f'\n  Formularios ligados: {total}. '
            f'Huérfanos (sin postulación): F-2.A={huerfanos["form2a"]}, F-2.B={huerfanos["form2b"]}; '
            f'postulaciones borrador creadas para ellos: {len(creadas)}. '
            f'Indicador de completado corregido: F-2.A={ajustados["form2a"]}, F-2.B={ajustados["form2b"]}.'
        )


def desenlazar(apps, schema_editor):
    """Rebuilds user, concurso, estado and fecha_envio of each form from its postulación."""
    for key, model_name in FORMULARIOS:
        Form = apps.get_model('subvencion', model_name)
        for form in Form.objects.select_related('postulacion').exclude(postulacion__isnull=True):
            p = form.postulacion
            completado = getattr(p, f'{key}_completado')
            if p.estado in EDITABLES:
                estado = 'enviada' if completado else p.estado
            else:
                estado = p.estado
            Form.objects.filter(pk=form.pk).update(
                user_id=p.usuario_id,
                concurso_id=p.concurso_id,
                estado=estado,
                fecha_envio=getattr(p, f'{key}_fecha_completado') if completado else None,
            )


class Migration(migrations.Migration):

    dependencies = [
        ('subvencion', '0007_formularios_postulacion_campo'),
    ]

    operations = [
        migrations.RunPython(enlazar, desenlazar),
    ]
