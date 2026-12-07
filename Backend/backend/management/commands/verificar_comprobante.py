"""
Checks a comprobante de envío that someone presents (the email the applicant
received): its verification code must belong to an envío of that folio, and the
record stored at that moment must be intact.

    python manage.py verificar_comprobante PO2612001 4F2A-9C1B-77D0-E35A
    python manage.py verificar_comprobante PO2612001          # lists the envíos of the folio and their codes

Exit code 1 if the code doesn't match or the record was altered.
"""
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from backend import comprobantes
from backend.models import ComprobanteEnvio, Postulacion


class Command(BaseCommand):
    help = 'Verifica el código de un comprobante de envío.'

    def add_arguments(self, parser):
        parser.add_argument('folio')
        parser.add_argument('codigo', nargs='?', help='Código de verificación impreso en el comprobante.')

    def handle(self, *args, folio, codigo=None, **opciones):
        postulacion = Postulacion.objects.filter(codigo_folio__iexact=folio.strip()).select_related('concurso').first()
        if postulacion is None:
            raise CommandError(f'No existe una postulación con el folio {folio}.')

        if not codigo:
            filas = ComprobanteEnvio.objects.filter(postulacion=postulacion)
            if not filas:
                self.stdout.write(self.style.WARNING(f'{postulacion.codigo_folio} no tiene comprobantes.'))
            for c in filas:
                estado = 'íntegro' if comprobantes.integro(c) else 'ALTERADO'
                self.stdout.write(f'Envío N° {c.numero_envio}  {self._fecha(c)}  código {c.codigo}  ({estado})')
            return

        comprobante = comprobantes.buscar(postulacion.codigo_folio, codigo)
        if comprobante is None:
            raise CommandError(f'El código {codigo} no corresponde a ningún envío de {postulacion.codigo_folio}: '
                               f'el comprobante no es válido.')
        if not comprobantes.integro(comprobante):
            raise CommandError(f'El código corresponde al envío N° {comprobante.numero_envio}, pero el registro '
                               f'guardado fue modificado después del envío.')
        datos = comprobante.datos
        institucion = datos.get('institucion') or {}
        self.stdout.write(self.style.SUCCESS('Comprobante válido.'))
        self.stdout.write(f'  Folio:        {postulacion.codigo_folio}')
        self.stdout.write(f'  Concurso:     {postulacion.concurso.nombre}')
        self.stdout.write(f'  Envío N°:     {comprobante.numero_envio}, el {self._fecha(comprobante)}')
        self.stdout.write(f'  Institución:  {institucion.get("nombre") or "-"} ({institucion.get("rut") or "sin RUT"})')
        self.stdout.write(f'  Documentos:   {len(datos.get("archivos") or [])}')

    @staticmethod
    def _fecha(comprobante):
        return timezone.localtime(comprobante.fecha_envio).strftime('%d-%m-%Y %H:%M:%S')
