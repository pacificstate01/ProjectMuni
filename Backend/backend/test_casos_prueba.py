"""
Casos de prueba CP-21 a CP-26 (integridad del modelo de datos, concurrencia,
versiones de JSON, consistencia BD <-> MinIO y restauración).

Los que dependen de bloqueos de fila (select_for_update) solo pueden probarse en
PostgreSQL: en SQLite se omiten y corren en el CI.
"""
import io
import json
import shutil
import tempfile
import threading
from datetime import timedelta
from unittest import SkipTest, mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import CommandError, call_command
from django.db import DatabaseError, IntegrityError, connection, transaction
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from backend import estados
from backend.maquina_estados import TransicionInvalida, cambiar_estado
from backend.models import Concurso, HistorialEstado, Postulacion
from backend.tests import PASO4_2A_OK, PASO7_2B_OK, User, crear_postulacion
from subvencion import archivos, esquemas
from subvencion.models import Form2ASubmission, Form2BSubmission


def solo_postgres():
    if connection.vendor != 'postgresql':
        raise SkipTest('select_for_update solo bloquea filas en PostgreSQL (corre en el CI)')


def concurso_abierto(**campos):
    return Concurso.objects.create(
        nombre='Concurso', descripcion='d', estado='activo',
        fecha_apertura=timezone.now() - timedelta(days=1), fecha_cierre=timezone.now() + timedelta(days=10),
        **campos,
    )


def en_hilos(*funciones):
    """Runs the functions at the same time (each in its own thread and DB connection)."""
    barrera = threading.Barrier(len(funciones))

    def correr(funcion):
        try:
            barrera.wait()
            funcion()
        finally:
            connection.close()

    hilos = [threading.Thread(target=correr, args=(f,)) for f in funciones]
    for hilo in hilos:
        hilo.start()
    for hilo in hilos:
        hilo.join()


class CP21_formulario_sin_postulacion(TestCase):
    """Un formulario existe solo dentro de una postulación válida, y hay uno de cada tipo por postulación."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.concurso = concurso_abierto()

    def test_formulario_sin_postulacion_lanza_integrity_error(self):
        for modelo in (Form2ASubmission, Form2BSubmission):
            with self.subTest(modelo=modelo.__name__):
                with self.assertRaises(IntegrityError), transaction.atomic():
                    modelo.objects.create(paso1_data={})
                self.assertFalse(modelo.objects.exists())

    def test_formulario_con_postulacion_inexistente_lanza_integrity_error(self):
        for modelo in (Form2ASubmission, Form2BSubmission):
            with self.subTest(modelo=modelo.__name__):
                with self.assertRaises(IntegrityError), transaction.atomic():
                    modelo.objects.create(postulacion_id=999999, paso1_data={})
                    connection.check_constraints()  # FKs are checked at commit time
                self.assertFalse(modelo.objects.exists())

    def test_segundo_formulario_para_la_misma_postulacion_falla(self):
        postulacion, f2a, f2b = crear_postulacion(self.vecino, self.concurso, completados=False)
        for modelo in (Form2ASubmission, Form2BSubmission):
            with self.subTest(modelo=modelo.__name__):
                with self.assertRaises(IntegrityError), transaction.atomic():
                    modelo.objects.create(postulacion=postulacion, paso1_data={})
                self.assertEqual(modelo.objects.filter(postulacion=postulacion).count(), 1)


class CP22_transicion_invalida_y_concurrencia(TransactionTestCase):
    """Solo las transiciones de estados.TRANSICIONES; dos decisiones simultáneas -> gana una."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                                  is_inspector=True)
        self.concurso = concurso_abierto()

    def test_transicion_no_permitida_se_rechaza_y_no_deja_historial(self):
        casos = [
            (estados.BORRADOR, estados.ADMISIBLE),
            (estados.ENVIADA, estados.NO_ADMISIBLE),
            (estados.ADMISIBLE, estados.EN_REVISION),
            (estados.NO_ADMISIBLE, estados.REQUIERE_SUBSANACION),
        ]
        for actual, nuevo in casos:
            with self.subTest(de=actual, a=nuevo):
                postulacion, _, _ = crear_postulacion(self.vecino, concurso_abierto(), estado=actual)
                historial = HistorialEstado.objects.filter(postulacion=postulacion).count()
                with self.assertRaises(TransicionInvalida):
                    cambiar_estado(postulacion, nuevo, self.inspector, motivo='x')
                postulacion.refresh_from_db()
                self.assertEqual(postulacion.estado, actual)
                self.assertEqual(HistorialEstado.objects.filter(postulacion=postulacion).count(), historial)

    def test_la_api_responde_409_sin_tocar_estado_ni_historial(self):
        postulacion, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.BORRADOR)
        client = APIClient()
        client.force_authenticate(self.inspector)
        response = client.post(f'/api/postulaciones/{postulacion.id}/evaluate/',
                               {'accion': estados.DECLARAR_ADMISIBLE}, format='json')
        self.assertEqual(response.status_code, 409, response.content)
        postulacion.refresh_from_db()
        self.assertEqual(postulacion.estado, estados.BORRADOR)
        self.assertFalse(postulacion.historial.filter(estado_nuevo=estados.ADMISIBLE).exists())

    def test_dos_evaluaciones_simultaneas_solo_una_se_confirma(self):
        solo_postgres()
        for ronda in range(3):
            with self.subTest(ronda=ronda):
                postulacion, _, _ = crear_postulacion(self.vecino, concurso_abierto(), estado=estados.EN_REVISION)
                resultados = []

                def decidir(destino, motivo):
                    copia = Postulacion.objects.get(pk=postulacion.pk)  # both read 'en_revision'
                    try:
                        cambiar_estado(copia, destino, self.inspector, motivo=motivo)
                        resultados.append(destino)
                    except TransicionInvalida:
                        resultados.append('conflicto')

                en_hilos(lambda: decidir(estados.ADMISIBLE, ''), lambda: decidir(estados.NO_ADMISIBLE, 'x'))

                self.assertEqual(resultados.count('conflicto'), 1, resultados)
                ganador = next(r for r in resultados if r != 'conflicto')
                postulacion.refresh_from_db()
                self.assertEqual(postulacion.estado, ganador)
                decisiones = postulacion.historial.filter(estado_anterior=estados.EN_REVISION)
                self.assertEqual(decisiones.count(), 1)
                self.assertEqual(decisiones.get().estado_nuevo, ganador)


class CP23_migracion_json(TestCase):
    """Formularios de una versión anterior del esquema se migran; JSON inválido se rechaza."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.concurso = concurso_abierto()
        self.client = APIClient()
        self.client.force_authenticate(self.vecino)

    def test_registro_con_version_anterior_se_lee_y_migra(self):
        _, _, form = crear_postulacion(self.vecino, self.concurso, completados=False, form2a=False,
                                       form2b={'paso1_data': {'titulo': 'T', 'informacionRelevante': 'nota'}})

        def v1_a_v2(f):  # a hypothetical v2 that renames a key
            f.paso1_data['informacion_relevante'] = f.paso1_data.pop('informacionRelevante', '')

        # Pretend v2 is current: the stored form (v1) is now "previous"
        with mock.patch.object(esquemas, 'SCHEMA_VERSION_ACTUAL', 2), \
                mock.patch.dict(esquemas.MIGRACIONES, {('form2b', 1): v1_a_v2}):
            leido = Form2BSubmission.objects.get(pk=form.pk)
            self.assertEqual(leido.schema_version, 1)
            esquemas.migrar_form(leido, 1, 2)
            leido.save()

        leido = Form2BSubmission.objects.get(pk=form.pk)
        self.assertEqual(leido.schema_version, 2)
        self.assertEqual(leido.paso1_data, {'titulo': 'T', 'informacion_relevante': 'nota'})

    def test_migracion_sin_paso_registrado_o_hacia_atras_falla_sin_tocar_el_formulario(self):
        _, _, form = crear_postulacion(self.vecino, self.concurso, completados=False, form2a=False,
                                       form2b={'paso1_data': {'titulo': 'T'}})
        with mock.patch.object(esquemas, 'SCHEMA_VERSION_ACTUAL', 2):
            with self.assertRaises(ValueError):
                esquemas.migrar_form(form, 1, 2)  # no step registered
        with self.assertRaises(ValueError):
            esquemas.migrar_form(form, 1, 0)
        with self.assertRaises(ValueError):
            esquemas.migrar_form(form, 2, 2)  # the form isn't in v2
        form.refresh_from_db()
        self.assertEqual((form.schema_version, form.paso1_data), (1, {'titulo': 'T'}))

    def test_json_con_claves_desconocidas_o_tipos_erroneos_se_rechaza(self):
        self.assertEqual(esquemas.errores_paso('form2b', 'paso1', {'titulo': 'T', 'campo_raro': 1}),
                         {'paso1.campo_raro': 'Campo no permitido.'})
        self.assertEqual(esquemas.errores_paso('form2b', 'paso1', {'titulo': ['no', 'texto']}),
                         {'paso1.titulo': 'Tipo de dato inválido.'})

        _, form2a, _ = crear_postulacion(self.vecino, self.concurso, completados=False,
                                         form2a={'paso1_data': {'institucion': 'Original'}}, form2b=False)
        url = f'/api/subvencion/form2a/{form2a.id}/'
        for datos, campo in (({'institucion': 'X', 'clave_rara': 'y'}, 'paso1.clave_rara'),
                             ({'institucion': 123}, 'paso1.institucion'),
                             ({'directiva': 'no es lista'}, 'paso1.directiva')):
            with self.subTest(datos=datos):
                response = self.client.patch(url, {'paso1_data': datos}, format='json')
                self.assertEqual(response.status_code, 400, response.content)
                self.assertIn(campo, response.data['campos'])
        form2a.refresh_from_db()
        self.assertEqual(form2a.paso1_data, {'institucion': 'Original'})


class CP24_falla_postgres_minio(TestCase):
    """
    Una falla entre subir el archivo y confirmar en la BD (o al revés) no deja
    objetos sin ruta ni rutas sin objeto.
    """

    def setUp(self):
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        ajustes = override_settings(MEDIA_ROOT=self.media)
        ajustes.enable()
        self.addCleanup(ajustes.disable)

        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.concurso = concurso_abierto()
        self.postulacion, self.form2a, _ = crear_postulacion(
            self.vecino, self.concurso, completados=False, form2a={'paso6_data': {}}, form2b=False,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.vecino)
        self.client.raise_request_exception = False  # a failure must come back as a 500, not crash the test

    def _subir(self, **archivos_y_datos):
        datos = {k: SimpleUploadedFile(f'{k}.pdf', b'%PDF-1.4 ' + k.encode()) if not isinstance(v, str) else v
                 for k, v in archivos_y_datos.items()}
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.patch(f'/api/subvencion/form2a/{self.form2a.id}/', datos, format='multipart')

    def _paso6(self):
        self.form2a.refresh_from_db()
        return self.form2a.paso6_data

    def assertConsistente(self):
        reporte = __import__('backend.management.commands.verificar_integridad', fromlist=['reporte']).reporte()
        self.assertEqual(reporte['referencias_sin_objeto'], [], 'ruta sin objeto')
        self.assertEqual(reporte['objetos_sin_referencia'], [], 'objeto sin ruta')
        return reporte

    def test_subida_y_reemplazo_correctos(self):
        self.assertEqual(self._subir(doc1=True).status_code, 200)
        primera = self._paso6()['doc1']
        self.assertEqual(self.assertConsistente()['conteos']['objetos'], 1)

        self.assertEqual(self._subir(doc1=True).status_code, 200)
        segunda = self._paso6()['doc1']
        self.assertNotEqual(primera, segunda)  # new name: nothing is overwritten in place
        self.assertEqual(archivos.objetos_en_storage(), {segunda})  # the replaced file was deleted after commit
        self.assertConsistente()

    def test_falla_la_bd_despues_de_subir_a_minio(self):
        self._subir(doc1=True)
        anterior = self._paso6()['doc1']
        from subvencion.views import Form2AViewSet
        original = Form2AViewSet._handle_files

        def sube_y_falla_la_bd(vista, request, instance, subir):
            original(vista, request, instance, subir)  # files already in storage, paths saved
            raise DatabaseError('se perdió la conexión con PostgreSQL antes del commit')

        with mock.patch.object(Form2AViewSet, '_handle_files', sube_y_falla_la_bd),                 self.assertLogs('django.request', 'ERROR'):
            response = self._subir(doc1=True, doc2=True)
        self.assertEqual(response.status_code, 500)
        self.assertEqual(self._paso6(), {'doc1': anterior})  # rolled back
        self.assertEqual(archivos.objetos_en_storage(), {anterior})  # new uploads removed, old one kept
        self.assertConsistente()

    def test_falla_minio_despues_de_escribir_en_la_bd(self):
        self._subir(doc1=True)
        anterior = self._paso6()['doc1']
        from subvencion import views
        real = views.guardar_archivo
        llamadas = []

        def minio_falla_en_el_segundo(*args):
            llamadas.append(args)
            if len(llamadas) == 2:
                raise ConnectionError('MinIO no responde')
            return real(*args)

        with mock.patch.object(views, 'guardar_archivo', minio_falla_en_el_segundo),                 self.assertLogs('django.request', 'ERROR'):
            # The JSON part is written to the DB first, then the uploads start
            response = self._subir(paso6_data=json.dumps({'doc1': anterior, 'no_residente': True}),
                                   doc1=True, doc2=True)
        self.assertEqual(response.status_code, 500)
        self.assertEqual(len(llamadas), 2)
        self.assertEqual(self._paso6(), {'doc1': anterior})  # the JSON change was rolled back too
        self.assertEqual(archivos.objetos_en_storage(), {anterior})  # the first new upload was removed
        self.assertConsistente()

    def test_si_no_se_puede_borrar_el_reemplazado_queda_huerfano_y_se_purga(self):
        self._subir(doc1=True)
        anterior = self._paso6()['doc1']
        with mock.patch('subvencion.archivos.default_storage') as storage_caido,                 self.assertLogs('subvencion.archivos', 'ERROR'):
            storage_caido.delete.side_effect = ConnectionError('MinIO no responde')
            self.assertEqual(self._subir(doc1=True).status_code, 200)  # the save itself is fine
        nueva = self._paso6()['doc1']

        reporte = __import__('backend.management.commands.verificar_integridad', fromlist=['reporte']).reporte()
        self.assertEqual(reporte['referencias_sin_objeto'], [])  # never a path without its object
        self.assertEqual(reporte['objetos_sin_referencia'], [anterior])

        call_command('verificar_integridad', '--purgar', stdout=io.StringIO())  # < 24 h: kept
        self.assertEqual(archivos.objetos_en_storage(), {anterior, nueva})
        call_command('verificar_integridad', '--purgar', '--horas', '0', stdout=io.StringIO())
        self.assertEqual(archivos.objetos_en_storage(), {nueva})
        self.assertConsistente()

    def test_un_archivo_aun_citado_en_una_subsanacion_no_se_borra(self):
        self._subir(doc1=True)
        anterior = self._paso6()['doc1']
        Postulacion.objects.filter(pk=self.postulacion.pk).update(
            observaciones_campos={'form2a': {'paso6': {'doc1': {'motivo': 'ilegible', 'valor_anterior': anterior}}}})
        self.assertEqual(self._subir(doc1=True).status_code, 200)
        self.assertIn(anterior, archivos.objetos_en_storage())
        self.assertConsistente()


class CP25_vencimiento_vs_reenvio(TransactionTestCase):
    """Reenvío de una subsanación y expire_subsanaciones a la vez: un solo resultado, historial coherente."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                                  is_inspector=True)

    def _en_subsanacion(self, dias_desde_solicitud):
        concurso = concurso_abierto()
        postulacion, _, _ = crear_postulacion(
            self.vecino, concurso, estado=estados.EN_REVISION,
            form2a={'paso4_data': PASO4_2A_OK}, form2b={'paso7_data': PASO7_2B_OK},
        )
        cambiar_estado(postulacion, estados.REQUIERE_SUBSANACION, self.inspector, motivo='Corregir')
        Postulacion.objects.filter(pk=postulacion.pk).update(
            fecha_subsanacion=timezone.now() - timedelta(days=dias_desde_solicitud))
        return postulacion

    def _reenviar(self, postulacion):
        client = APIClient()
        client.force_authenticate(self.vecino)
        return client.post('/api/postulaciones/submit_postulacion/',
                           {'concurso_id': postulacion.concurso_id}, format='json')

    def _vencer(self):
        salida = io.StringIO()
        call_command('expire_subsanaciones', stdout=salida)
        return salida.getvalue()

    def assertCoherente(self, postulacion):
        postulacion.refresh_from_db()
        self.assertIn(postulacion.estado, (estados.ENVIADA, estados.NO_ADMISIBLE))
        salidas = postulacion.historial.filter(estado_anterior=estados.REQUIERE_SUBSANACION)
        self.assertEqual(salidas.count(), 1)
        self.assertEqual(salidas.get().estado_nuevo, postulacion.estado)
        self.assertEqual(postulacion.historial.order_by('-fecha', '-id').first().estado_nuevo, postulacion.estado)
        return postulacion.estado

    def test_reenvio_dentro_de_plazo_y_luego_vencimiento(self):
        postulacion = self._en_subsanacion(dias_desde_solicitud=14)
        self.assertEqual(self._reenviar(postulacion).status_code, 200)
        self._vencer()
        self.assertEqual(self.assertCoherente(postulacion), estados.ENVIADA)

    def test_vencida_no_se_puede_reenviar(self):
        postulacion = self._en_subsanacion(dias_desde_solicitud=16)
        self.assertIn('1 postulación declarada no admisible', self._vencer())
        self.assertEqual(self._reenviar(postulacion).status_code, 400)
        self.assertEqual(self.assertCoherente(postulacion), estados.NO_ADMISIBLE)

    def test_reenvio_y_vencimiento_simultaneos(self):
        solo_postgres()
        from backend.management.commands import expire_subsanaciones
        # The scheduler runs at the deadline while the applicant clicks "send": each one,
        # with its own clock reading, believes it may act. The row lock decides.
        en_el_limite = mock.Mock(now=lambda: timezone.now() + timedelta(days=2))
        vistos = set()
        for ronda in range(4):
            with self.subTest(ronda=ronda):
                postulacion = self._en_subsanacion(dias_desde_solicitud=14)
                respuesta = {}
                salida = {}
                with mock.patch.object(expire_subsanaciones, 'timezone', en_el_limite):
                    en_hilos(lambda: respuesta.setdefault('r', self._reenviar(postulacion)),
                             lambda: salida.setdefault('s', self._vencer()))

                final = self.assertCoherente(postulacion)
                vistos.add(final)
                if final == estados.ENVIADA:
                    self.assertEqual(respuesta['r'].status_code, 200)
                    self.assertIn('0 postulaciones declaradas no admisible', salida['s'])
                else:
                    self.assertEqual(respuesta['r'].status_code, 400)
                    self.assertIn('1 postulación declarada no admisible', salida['s'])
        self.assertTrue(vistos <= {estados.ENVIADA, estados.NO_ADMISIBLE})


class CP26_restauracion_conjunta(TestCase):
    """
    El lado Django de la verificación de scripts/restore.sh: verificar_integridad
    compara los conteos con el manifiesto del punto de respaldo. El script
    completo (pg_dump + mc mirror -> restaurar -> verificar) corre en el job
    "Stack completo" del CI.
    """

    def setUp(self):
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        ajustes = override_settings(MEDIA_ROOT=self.media)
        ajustes.enable()
        self.addCleanup(ajustes.disable)
        vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.postulacion, self.form2a, _ = crear_postulacion(vecino, concurso_abierto(), completados=False)
        from django.core.files.base import ContentFile
        from django.core.files.storage import default_storage
        ruta = default_storage.save(
            archivos.prefijo('form2a', self.postulacion.concurso_id, vecino.id) + 'doc1_1_abc.pdf', ContentFile(b'x'))
        Form2ASubmission.objects.filter(pk=self.form2a.pk).update(paso6_data={'doc1': ruta})
        self.ruta = ruta

    def _manifiesto(self, **cambios):
        conteos = {
            'postulaciones': Postulacion.objects.count(), 'form2a': Form2ASubmission.objects.count(),
            'form2b': Form2BSubmission.objects.count(), 'historial': HistorialEstado.objects.count(),
            'objetos': 1, **cambios,
        }
        ruta = f'{self.media}/manifiesto.json'
        with open(ruta, 'w', encoding='utf-8') as f:
            json.dump({'punto': '2026-11-24_030000', 'conteos': conteos}, f)
        return ruta

    def test_coincide_con_el_punto_de_respaldo(self):
        salida = io.StringIO()
        call_command('verificar_integridad', '--esperado', self._manifiesto(), stdout=salida)
        self.assertIn('OK', salida.getvalue())

    def test_conteos_distintos_fallan(self):
        for clave in ('postulaciones', 'form2a', 'form2b', 'historial', 'objetos'):
            with self.subTest(clave=clave):
                with self.assertRaises(CommandError):
                    call_command('verificar_integridad', '--esperado', self._manifiesto(**{clave: 999}),
                                 stdout=io.StringIO())

    def test_archivo_faltante_falla_aunque_los_conteos_coincidan(self):
        from django.core.files.storage import default_storage
        default_storage.delete(self.ruta)
        with self.assertRaises(CommandError):
            call_command('verificar_integridad', '--esperado', self._manifiesto(objetos=0), stdout=io.StringIO())

    def test_salida_json_para_los_scripts(self):
        salida = io.StringIO()
        call_command('verificar_integridad', '--json', '--esperado', self._manifiesto(), stdout=salida)
        datos = json.loads(salida.getvalue())
        self.assertEqual(datos['conteos']['objetos'], 1)
        self.assertEqual(datos['diferencias'], {})
        self.assertEqual(datos['referencias_sin_objeto'], [])
