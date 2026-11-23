"""
Repairs existing postulaciones so the integrity constraints of the next
migration can be added, and prints what was repaired. Nothing is deleted.

- borrador with fecha_envio                -> fecha_envio cleared
- sent (enviada..no_admisible) w/o fecha_envio -> latest form completion date, or fecha_actualizacion
- fecha_envio earlier than fecha_creacion  -> fecha_creacion moved back to fecha_envio
- requiere_subsanacion w/o fecha_subsanacion -> fecha_evaluacion or fecha_actualizacion
- verdict (admisible / no_admisible) w/o fecha_evaluacion -> fecha_actualizacion
- verdict w/o evaluado_por                 -> last reviewer in the history, else the
                                              inactive technical user "Sistema"
- sent w/o codigo_folio                    -> folio assigned with the normal format
                                              ({PO|PE}{YY}{MM}{NNN}) by submission date,
                                              continuing each prefix's sequence
- concurso closing before opening          -> fecha_cierre = fecha_apertura

States and rules are written out on purpose (a migration must not depend on
app code that can change). QuerySet.update() keeps fecha_actualizacion intact.
"""
from collections import Counter, defaultdict

from django.db import migrations
from django.db.models import F

ENVIADOS = ('enviada', 'en_revision', 'requiere_subsanacion', 'admisible', 'no_admisible')
RESUELTOS = ('admisible', 'no_admisible')
SISTEMA_EMAIL = 'sistema@sistema.invalid'


def _usuario_sistema(apps):
    User = apps.get_model('users', 'CustomUser')
    user, _ = User.objects.get_or_create(
        email=SISTEMA_EMAIL,
        defaults={'username': 'sistema', 'is_active': False, 'primer_nombre': 'Sistema', 'password': '!'},
    )
    return user


def reparar(apps, schema_editor):
    Postulacion = apps.get_model('backend', 'Postulacion')
    HistorialEstado = apps.get_model('backend', 'HistorialEstado')
    Concurso = apps.get_model('backend', 'Concurso')
    conteo = Counter()
    sistema = None
    sin_folio = []

    for p in Postulacion.objects.select_related('concurso').order_by('id').iterator():
        campos = {}
        fecha_envio = p.fecha_envio
        if p.estado == 'borrador' and fecha_envio:
            campos['fecha_envio'] = fecha_envio = None
            conteo['borrador con fecha de envío'] += 1
        if p.estado in ENVIADOS and not fecha_envio:
            fechas = [f for f in (p.form2a_fecha_completado, p.form2b_fecha_completado) if f]
            campos['fecha_envio'] = fecha_envio = max(fechas) if fechas else p.fecha_actualizacion
            conteo['enviada sin fecha de envío'] += 1
        if fecha_envio and fecha_envio < p.fecha_creacion:
            campos['fecha_creacion'] = fecha_envio
            conteo['fecha de envío anterior a la creación'] += 1
        if p.estado == 'requiere_subsanacion' and not p.fecha_subsanacion:
            campos['fecha_subsanacion'] = p.fecha_evaluacion or p.fecha_actualizacion
            conteo['subsanación sin fecha'] += 1
        if p.estado in RESUELTOS:
            if not p.fecha_evaluacion:
                campos['fecha_evaluacion'] = p.fecha_actualizacion
                conteo['dictamen sin fecha de evaluación'] += 1
            if not p.evaluado_por_id:
                revisor = (HistorialEstado.objects.filter(postulacion_id=p.id, usuario__isnull=False)
                           .order_by('-fecha').values_list('usuario_id', flat=True).first())
                if revisor is None:
                    sistema = sistema or _usuario_sistema(apps)
                    revisor = sistema.id
                    conteo['dictamen sin evaluador (asignado a "Sistema")'] += 1
                else:
                    conteo['dictamen sin evaluador (tomado del historial)'] += 1
                campos['evaluado_por_id'] = revisor
        if p.estado in ENVIADOS and not p.codigo_folio:
            sin_folio.append((fecha_envio, p.id, p.concurso.tipo))
        if campos:
            Postulacion.objects.filter(pk=p.pk).update(**campos)

    # Folios: continue each {PO|PE}{YY}{MM} sequence, in submission order
    siguiente = defaultdict(int)
    for folio in Postulacion.objects.exclude(codigo_folio__isnull=True).values_list('codigo_folio', flat=True):
        prefijo, numero = folio[:6], folio[6:]
        if numero.isdigit():
            siguiente[prefijo] = max(siguiente[prefijo], int(numero))
    for fecha_envio, pk, tipo in sorted(sin_folio):
        prefijo = f"{'PO' if tipo == 'ordinario' else 'PE'}{fecha_envio:%y%m}"
        siguiente[prefijo] += 1
        Postulacion.objects.filter(pk=pk).update(codigo_folio=f'{prefijo}{siguiente[prefijo]:03d}')
        conteo['enviada sin folio (folio asignado)'] += 1

    invertidos = Concurso.objects.filter(fecha_cierre__lt=F('fecha_apertura'))
    conteo['concurso con cierre antes de la apertura'] += invertidos.count()
    invertidos.update(fecha_cierre=F('fecha_apertura'))

    reparados = {motivo: n for motivo, n in conteo.items() if n}
    if reparados:
        print('\n  Reparaciones de integridad:')
        for motivo, n in reparados.items():
            print(f'    - {motivo}: {n}')


class Migration(migrations.Migration):

    dependencies = [
        ('backend', '0015_columnas_promovidas'),
        ('users', '0005_customuser_must_change_password'),
    ]

    operations = [
        migrations.RunPython(reparar, migrations.RunPython.noop),
    ]
