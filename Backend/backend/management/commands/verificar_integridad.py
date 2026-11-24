"""
Checks that the database and the file storage (MinIO) agree, and optionally
that they match a backup point.

    python manage.py verificar_integridad                    # report (text)
    python manage.py verificar_integridad --json             # report (JSON)
    python manage.py verificar_integridad --esperado manifiesto.json   # compare with a backup point
    python manage.py verificar_integridad --esperado - < manifiesto.json
    python manage.py verificar_integridad --purgar           # delete unreferenced objects older than 24 h

Exit code 1 when a form points to a file that isn't stored, or when the counts
differ from --esperado. Unreferenced objects are only a warning: they don't
break anything (an upload whose save failed and couldn't be cleaned up, or a
backup taken while someone was uploading); --purgar removes them.
"""
import json
import sys
from datetime import timedelta

from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from backend.models import HistorialEstado, Postulacion
from subvencion import archivos
from subvencion.models import Form2ASubmission, Form2BSubmission

CONTEOS = ('postulaciones', 'form2a', 'form2b', 'historial', 'objetos')


def reporte():
    objetos = archivos.objetos_en_storage()
    referenciadas = archivos.rutas_referenciadas()
    return {
        'conteos': {
            'postulaciones': Postulacion.objects.count(),
            'form2a': Form2ASubmission.objects.count(),
            'form2b': Form2BSubmission.objects.count(),
            'historial': HistorialEstado.objects.count(),
            'objetos': len(objetos),
        },
        'referencias_sin_objeto': sorted(referenciadas - objetos),
        'objetos_sin_referencia': sorted(objetos - referenciadas),
    }


def diferencias(conteos, esperado):
    """{'historial': (esperado, actual), ...} for every count that doesn't match."""
    return {
        clave: (esperado[clave], conteos[clave])
        for clave in CONTEOS if clave in esperado and esperado[clave] != conteos[clave]
    }


class Command(BaseCommand):
    help = 'Verifica que la base de datos y el almacenamiento de archivos estén de acuerdo.'

    def add_arguments(self, parser):
        parser.add_argument('--json', action='store_true', help='Salida en JSON.')
        parser.add_argument('--esperado', help='manifiesto.json de un punto de respaldo ("-" = stdin).')
        parser.add_argument('--purgar', action='store_true',
                            help='Borra los objetos sin referencia más antiguos que --horas.')
        parser.add_argument('--horas', type=int, default=24,
                            help='Antigüedad mínima de un objeto para purgarlo (por defecto 24).')

    def handle(self, *args, **opciones):
        datos = reporte()

        if opciones['purgar']:
            limite = timezone.now() - timedelta(hours=opciones['horas'])
            purgados = [r for r in datos['objetos_sin_referencia'] if default_storage.get_modified_time(r) < limite]
            archivos.borrar(purgados)
            datos['purgados'] = purgados

        fallas = []
        if datos['referencias_sin_objeto']:
            fallas.append(f"{len(datos['referencias_sin_objeto'])} referencias apuntan a archivos inexistentes")
        if opciones['esperado']:
            esperado = self._leer_manifiesto(opciones['esperado'])
            datos['esperado'] = esperado
            datos['diferencias'] = {k: {'esperado': e, 'actual': a}
                                    for k, (e, a) in diferencias(datos['conteos'], esperado).items()}
            if datos['diferencias']:
                fallas.append('los conteos no coinciden con el respaldo')

        if opciones['json']:
            self.stdout.write(json.dumps(datos, ensure_ascii=False, indent=2))
        else:
            self._imprimir(datos)
        if fallas:
            raise CommandError('Verificación fallida: ' + '; '.join(fallas) + '.')

    def _leer_manifiesto(self, ruta):
        try:
            texto = sys.stdin.read() if ruta == '-' else open(ruta, encoding='utf-8').read()
            manifiesto = json.loads(texto)
        except (OSError, ValueError) as e:
            raise CommandError(f'No se pudo leer el manifiesto: {e}')
        return manifiesto.get('conteos', manifiesto)

    def _imprimir(self, datos):
        esperado = datos.get('esperado', {})
        self.stdout.write(f"{'':16}{'actual':>10}" + (f"{'respaldo':>10}" if esperado else ''))
        for clave in CONTEOS:
            linea = f'{clave:16}{datos["conteos"][clave]:>10}'
            if clave in esperado:
                marca = '' if esperado[clave] == datos['conteos'][clave] else '  <-- distinto'
                linea += f'{esperado[clave]:>10}{marca}'
            self.stdout.write(linea)
        for ruta in datos['referencias_sin_objeto']:
            self.stdout.write(self.style.ERROR(f'Falta el archivo: {ruta}'))
        if datos['objetos_sin_referencia']:
            self.stdout.write(self.style.WARNING(
                f"{len(datos['objetos_sin_referencia'])} archivos sin referencia (no rompen nada; "
                f"se borran con --purgar)."))
        for ruta in datos.get('purgados', []):
            self.stdout.write(f'Purgado: {ruta}')
        if not datos['referencias_sin_objeto'] and not datos.get('diferencias'):
            self.stdout.write(self.style.SUCCESS('OK: base de datos y archivos coinciden.'))
