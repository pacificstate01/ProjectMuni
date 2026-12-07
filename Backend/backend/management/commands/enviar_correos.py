"""
The email outbox by hand (the scheduler sends it on its own every minute).

    python manage.py enviar_correos                        # one pass: sends what is due
    python manage.py enviar_correos --listar               # pending, failed and discarded emails, with their error
    python manage.py enviar_correos --listar --todos       # also the sent ones (the last 50)
    python manage.py enviar_correos --listar --folio PO2612001
    python manage.py enviar_correos --reintentar 12 15     # puts those emails back in the queue and sends them now
    python manage.py enviar_correos --reintentar-fallidos  # the same, for every failed email

In Docker: docker compose exec scheduler python manage.py enviar_correos --listar
"""
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from backend import correo
from backend.models import NotificacionCorreo as Correo

POR_REVISAR = (Correo.PENDIENTE, Correo.ENVIANDO, Correo.FALLIDO, Correo.DESCARTADO)


class Command(BaseCommand):
    help = 'Envía los correos pendientes, los lista o los vuelve a poner en la cola.'

    def add_arguments(self, parser):
        parser.add_argument('--listar', action='store_true',
                            help='Lista los correos pendientes, fallidos y descartados.')
        parser.add_argument('--todos', action='store_true', help='Con --listar: también los enviados.')
        parser.add_argument('--folio', help='Con --listar: solo los de esa postulación.')
        parser.add_argument('--reintentar', nargs='+', type=int, metavar='ID',
                            help='Vuelve a poner esos correos en la cola y los envía ahora.')
        parser.add_argument('--reintentar-fallidos', action='store_true',
                            help='Lo mismo, para todos los correos fallidos.')

    def handle(self, *args, **opciones):
        if opciones['listar']:
            return self._listar(opciones['todos'], opciones['folio'])

        if opciones['reintentar'] or opciones['reintentar_fallidos']:
            ids = opciones['reintentar'] or list(
                Correo.objects.filter(estado_envio=Correo.FALLIDO).values_list('pk', flat=True))
            existentes = set(Correo.objects.filter(pk__in=ids).values_list('pk', flat=True))
            faltan = sorted(set(ids) - existentes)
            if faltan:
                raise CommandError(f'No existen los correos: {", ".join(map(str, faltan))}.')
            encolados = correo.reencolar(ids)
            if encolados < len(ids):
                self.stdout.write(self.style.WARNING(
                    f'{len(ids) - encolados} no se reencolaron: se están enviando ahora, o no se pudieron '
                    f'preparar (vea su error con --listar).'))
            resumen = correo.entregar(ids=ids)
        else:
            resumen = correo.entregar()
        self._resumen(resumen)

    def _resumen(self, r):
        texto = f"Enviados: {r['enviados']}. Por reintentar: {r['reintentar']}. Fallidos: {r['fallidos']}."
        if r['descartados']:
            texto += f" Descartados por antigüedad: {r['descartados']}."
        estilo = self.style.SUCCESS if not (r['reintentar'] or r['fallidos']) else self.style.WARNING
        self.stdout.write(estilo(texto))

    def _listar(self, todos, folio):
        filas = Correo.objects.select_related('postulacion').order_by('-creado', '-id')
        if folio:
            filas = filas.filter(postulacion__codigo_folio__iexact=folio.strip())
        if not todos:
            filas = filas.filter(estado_envio__in=POR_REVISAR)
        filas = list(filas[:50])
        if not filas:
            self.stdout.write(self.style.SUCCESS(
                'No hay correos.' if todos or folio else 'No hay correos pendientes ni fallidos.'))
            return
        for f in filas:
            fecha = timezone.localtime(f.enviado_en or f.creado).strftime('%d-%m-%Y %H:%M')
            linea = (f'#{f.pk:<6} {f.get_estado_envio_display():<10} {fecha}  '
                     f'{f.postulacion.codigo_folio or f.postulacion_id}  {f.get_tipo_display()}  '
                     f'-> {f.destinatario}{"" if f.es_cuenta else " (institución)"}  intentos: {f.intentos}')
            if f.estado_envio == Correo.PENDIENTE:
                linea += f'  próximo: {timezone.localtime(f.proximo_intento):%d-%m %H:%M}'
            estilo = {Correo.FALLIDO: self.style.ERROR, Correo.DESCARTADO: self.style.WARNING}.get(
                f.estado_envio, lambda x: x)
            self.stdout.write(estilo(linea))
            if f.ultimo_error:
                self.stdout.write(f'         {f.ultimo_error[:300]}')
