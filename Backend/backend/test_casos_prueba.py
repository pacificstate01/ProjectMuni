"""
Casos de prueba CP-21 a CP-31 (integridad del modelo de datos, concurrencia,
versiones de JSON, consistencia BD <-> MinIO, restauración y correos al
postulante).

Los que dependen de bloqueos de fila (select_for_update) o de dos procesos
escribiendo a la vez solo pueden probarse en PostgreSQL: en SQLite se omiten y
corren en el CI.
"""
import io
import json
import shutil
import smtplib
import tempfile
import threading
import time
from datetime import timedelta
from unittest import SkipTest, mock

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.mail.backends.base import BaseEmailBackend
from django.core.management import CommandError, call_command
from django.db import DatabaseError, IntegrityError, connection, transaction
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from backend import comprobantes, correo, estados
from backend.maquina_estados import TransicionInvalida, cambiar_estado
from backend.models import ComprobanteEnvio, Concurso, HistorialEstado, NotificacionCorreo, Postulacion
from backend.tests import AJUSTES_CORREO, PASO4_2A_OK, PASO7_2B_OK, User, crear_postulacion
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
    """
    Runs the functions at the same time (each in its own thread and DB connection).
    An exception in a thread is raised here, so the test fails on it instead of
    going on with one participant less.
    """
    barrera = threading.Barrier(len(funciones))
    errores = []

    def correr(funcion):
        try:
            barrera.wait()
            funcion()
        except Exception as error:
            errores.append(error)
        finally:
            connection.close()

    hilos = [threading.Thread(target=correr, args=(f,)) for f in funciones]
    for hilo in hilos:
        hilo.start()
    for hilo in hilos:
        hilo.join()
    if errores:
        raise errores[0]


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


# --- CP-27 a CP-31: correos al postulante ---

class BackendCaido(BaseEmailBackend):
    """Servidor de correo caído: rechaza toda conexión. Anota el Message-ID de lo que se intentó enviar."""
    llamadas = 0
    intentados = []

    def send_messages(self, email_messages):
        BackendCaido.llamadas += 1
        BackendCaido.intentados.extend(mensaje.extra_headers['Message-ID'] for mensaje in email_messages)
        raise ConnectionRefusedError(111, 'Connection refused')


class BackendRechazaInstitucion(BaseEmailBackend):
    """Acepta todo, salvo la dirección de la institución, que rechaza para siempre (550)."""

    def send_messages(self, email_messages):
        for mensaje in email_messages:
            if 'institucion@example.com' in mensaje.to:
                raise smtplib.SMTPRecipientsRefused({'institucion@example.com': (550, b'5.1.1 No such user')})
            mail.outbox.append(mensaje)
        return len(email_messages)


class BackendLento(BaseEmailBackend):
    """
    Se demora en cada mensaje y anota lo que envió y desde qué hilo (CP-31). Si la
    prueba pone `primer_envio` (una barrera), el primer mensaje de cada hilo espera
    al del otro: así los dos remitentes compiten de verdad por las filas.
    """
    enviados = []
    hilos = set()
    primer_envio = None
    candado = threading.Lock()

    def send_messages(self, email_messages):
        hilo = threading.get_ident()
        if BackendLento.primer_envio is not None and hilo not in BackendLento.hilos:
            BackendLento.hilos.add(hilo)
            BackendLento.primer_envio.wait(timeout=10)  # until the other sender also has a row of its own
        for mensaje in email_messages:
            time.sleep(0.05)
            with BackendLento.candado:
                BackendLento.enviados.append((mensaje.extra_headers['Message-ID'], hilo))
        return len(email_messages)


INSTITUCION = 'Junta de Vecinos Villa Las Palmas'
PROYECTO = 'Mejoramiento de la sede vecinal'


def postulacion_completa(usuario, concurso, estado=estados.BORRADOR, **campos):
    """Lista para enviar: correo de la institución en el F-2.A, montos que coinciden y dos documentos."""
    carpeta = f'uploads/concurso_{concurso.id}/form2a_user_{usuario.id}'
    return crear_postulacion(
        usuario, concurso, estado=estado,
        form2a={'paso1_data': {'correo': 'institucion@example.com', 'institucion': INSTITUCION, 'rut': '76.354.771-K'},
                'paso4_data': PASO4_2A_OK,
                'paso6_data': {'doc1': f'{carpeta}/doc1_1_aaa.pdf', 'doc13': f'{carpeta}/doc13_1_bbb.pdf'}},
        form2b={'paso1_data': {'titulo': PROYECTO}, 'paso7_data': PASO7_2B_OK},
        nombre_institucion=INSTITUCION, rut_institucion='76354771-K', titulo_proyecto=PROYECTO,
        monto_solicitado=50000, **campos,
    )[0]


def enviar_postulacion(usuario, concurso):
    client = APIClient()
    client.force_authenticate(usuario)
    return client.post('/api/postulaciones/submit_postulacion/', {'concurso_id': concurso.id}, format='json')


@AJUSTES_CORREO
class CP27_comprobante_de_envio(TestCase):
    """
    Al enviar: un correo por destinatario que dice el nuevo estado y es el
    comprobante de envío, con los datos de la postulación y un código que se
    puede verificar. Al reenviar tras una subsanación, el comprobante de reenvío.
    """

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='vecino@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                                  is_inspector=True)
        self.concurso = concurso_abierto()
        self.postulacion = postulacion_completa(self.vecino, self.concurso)

    def _enviar(self):
        with self.captureOnCommitCallbacks(execute=True):
            response = enviar_postulacion(self.vecino, self.concurso)
        self.assertEqual(response.status_code, 200, response.content)
        self.postulacion.refresh_from_db()
        return response

    def test_el_envio_manda_el_comprobante_a_cada_destinatario_por_separado(self):
        response = self._enviar()
        p = self.postulacion
        comprobante = ComprobanteEnvio.objects.get(postulacion=p)
        self.assertEqual(response.data['correo_comprobante'], 'vecino@example.com')
        # The registered account first; each address gets its own message
        self.assertEqual([m.to for m in mail.outbox], [['vecino@example.com'], ['institucion@example.com']])
        for mensaje in mail.outbox:
            self.assertEqual(mensaje.subject, f'Comprobante de envío - Postulación {p.codigo_folio}')
            for texto in ('Este correo es su comprobante de envío.', 'Estado: Enviada', f'Folio: {p.codigo_folio}',
                          'Concurso: Concurso', f'Institución: {INSTITUCION} (RUT 76.354.771-K)',
                          f'Proyecto: {PROYECTO}', 'Monto solicitado: $50.000', 'Envío N°: 1',
                          'Documentos adjuntos: 2 archivos', f'Código de verificación: {comprobante.codigo}',
                          f'/postulacionmenu/{self.concurso.id}'):
                self.assertIn(texto, mensaje.body)
            self.assertEqual(mensaje.extra_headers['Auto-Submitted'], 'auto-generated')
        self.assertNotEqual(mail.outbox[0].extra_headers['Message-ID'], mail.outbox[1].extra_headers['Message-ID'])

        filas = NotificacionCorreo.objects.filter(postulacion=p).order_by('id')
        self.assertEqual([(f.es_cuenta, f.tipo, f.estado_envio) for f in filas],
                         [(True, 'comprobante_envio', 'enviado'), (False, 'comprobante_envio', 'enviado')])
        self.assertEqual(comprobante.historial, p.historial.get(estado_nuevo=estados.ENVIADA))
        self.assertEqual(comprobante.numero_envio, 1)
        self.assertTrue(comprobantes.integro(comprobante))
        self.assertEqual(comprobante.datos['formularios']['form2a']['paso1']['institucion'], INSTITUCION)
        self.assertEqual(len(comprobante.datos['archivos']), 2)

    def test_el_reenvio_manda_el_comprobante_de_reenvio(self):
        self._enviar()
        primer_envio = self.postulacion.fecha_envio
        cambiar_estado(self.postulacion, estados.EN_REVISION, self.inspector)
        cambiar_estado(self.postulacion, estados.REQUIERE_SUBSANACION, self.inspector, motivo='Corregir el RUT',
                       observaciones={'form2a': {'paso1': {'rut': {'motivo': 'No coincide'}}}})
        mail.outbox.clear()
        self._enviar()
        p = self.postulacion
        segundo = ComprobanteEnvio.objects.get(postulacion=p, numero_envio=2)
        mensaje = mail.outbox[0]
        self.assertEqual(mensaje.subject, f'Comprobante de reenvío - Postulación {p.codigo_folio}')
        for texto in ('Este correo es su comprobante de reenvío.', 'Estado: Enviada', 'Envío N°: 2',
                      f'Fecha del primer envío: {timezone.localtime(primer_envio):%d-%m-%Y %H:%M:%S}',
                      f'Código de verificación: {segundo.codigo}'):
            self.assertIn(texto, mensaje.body)
        primero = ComprobanteEnvio.objects.get(postulacion=p, numero_envio=1)
        self.assertNotEqual(primero.sha256, segundo.sha256)

    def test_verificar_un_comprobante(self):
        self._enviar()
        comprobante = ComprobanteEnvio.objects.get(postulacion=self.postulacion)
        folio = self.postulacion.codigo_folio
        salida = io.StringIO()
        # Typed by hand: lower case and spaces instead of dashes
        call_command('verificar_comprobante', folio, comprobante.codigo.lower().replace('-', ' '), stdout=salida)
        self.assertIn('Comprobante válido', salida.getvalue())
        with self.assertRaisesMessage(CommandError, 'no corresponde'):
            call_command('verificar_comprobante', folio, '0000-0000-0000-0000', stdout=io.StringIO())
        listado = io.StringIO()
        call_command('verificar_comprobante', folio, stdout=listado)
        self.assertIn(comprobante.codigo, listado.getvalue())
        # Someone edits the stored record in the database: the code no longer vouches for it
        ComprobanteEnvio.objects.filter(pk=comprobante.pk).update(
            datos=dict(comprobante.datos, monto_solicitado=99999999))
        with self.assertRaisesMessage(CommandError, 'modificado'):
            call_command('verificar_comprobante', folio, comprobante.codigo, stdout=io.StringIO())
        # Or the columns shown next to it, outside the hash: the date or the envío number
        originales = {'datos': comprobante.datos, 'fecha_envio': comprobante.fecha_envio,
                      'numero_envio': comprobante.numero_envio}
        for cambio in ({'fecha_envio': comprobante.fecha_envio - timedelta(days=3)}, {'numero_envio': 7}):
            with self.subTest(cambio=cambio):
                ComprobanteEnvio.objects.filter(pk=comprobante.pk).update(**{**originales, **cambio})
                with self.assertRaisesMessage(CommandError, 'modificado'):
                    call_command('verificar_comprobante', folio, comprobante.codigo, stdout=io.StringIO())
        listado = io.StringIO()
        call_command('verificar_comprobante', folio, stdout=listado)
        self.assertIn('ALTERADO', listado.getvalue())

    def test_los_documentos_de_un_comprobante_no_se_borran_al_reemplazarlos(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media, ignore_errors=True)
        ajustes = override_settings(MEDIA_ROOT=media)
        ajustes.enable()
        self.addCleanup(ajustes.disable)
        postulacion, form2a, _ = crear_postulacion(self.vecino, concurso_abierto(), completados=False,
                                                   form2a={'paso6_data': {}}, form2b=False)
        client = APIClient()
        client.force_authenticate(self.vecino)

        def subir():
            with self.captureOnCommitCallbacks(execute=True):
                response = client.patch(f'/api/subvencion/form2a/{form2a.id}/',
                                        {'doc1': SimpleUploadedFile('doc1.pdf', b'%PDF-1.4 x')}, format='multipart')
            self.assertEqual(response.status_code, 200, response.content)
            form2a.refresh_from_db()
            return form2a.paso6_data['doc1']

        enviado = subir()
        historial = HistorialEstado.objects.create(postulacion=postulacion, estado_anterior=estados.BORRADOR,
                                                   estado_nuevo=estados.ENVIADA)
        ComprobanteEnvio.objects.create(postulacion=postulacion, historial=historial, numero_envio=1,
                                        fecha_envio=timezone.now(), datos={'archivos': [enviado]}, sha256='0' * 64)
        nuevo = subir()
        # Without the comprobante the replaced file would be deleted (CP-24); with it, it stays,
        # and verificar_integridad counts it as referenced (--purgar won't remove it)
        self.assertEqual(archivos.objetos_en_storage(), {enviado, nuevo})
        reporte = __import__('backend.management.commands.verificar_integridad', fromlist=['reporte']).reporte()
        self.assertEqual(reporte['objetos_sin_referencia'], [])


@AJUSTES_CORREO
class CP28_correo_de_subsanacion(TestCase):
    """Al pedir una subsanación: el nuevo estado, el plazo y cada campo con su nombre en el formulario y su motivo."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='vecino@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                                  is_inspector=True)
        self.postulacion = postulacion_completa(self.vecino, concurso_abierto(), estado=estados.EN_REVISION)

    def test_el_correo_lista_los_campos_por_su_nombre(self):
        p = self.postulacion
        client = APIClient()
        client.force_authenticate(self.inspector)
        with self.captureOnCommitCallbacks(execute=True):
            response = client.post(f'/api/postulaciones/{p.id}/solicitar-correccion/', {
                'comentarios': 'Revise los antecedentes adjuntos.',
                'observaciones': {'form2a': {'paso1': {'rut': 'No coincide con el certificado'},
                                             'paso6': {'doc13': 'El documento está ilegible'}}},
                'unlock_form2a': True,
            }, format='json')
        self.assertEqual(response.status_code, 200, response.content)
        p.refresh_from_db()
        self.assertEqual(len(mail.outbox), 2)  # the account and the institution
        mensaje = mail.outbox[0]
        self.assertEqual(mensaje.subject, f'Su postulación requiere subsanación - Postulación {p.codigo_folio}')
        plazo = timezone.localtime(p.fecha_limite_subsanacion)
        for texto in ('Estado: Requiere subsanación',
                      f'Plazo para enviar las correcciones: hasta el {plazo:%d-%m-%Y %H:%M}',
                      '- F-2.A, I. Identificación de la institución, RUT de la institución: '
                      'No coincide con el certificado',
                      '- F-2.A, VI. Domicilio y antecedentes adjuntos, 10. Antecedentes varios: '
                      'El documento está ilegible',
                      'Observaciones del revisor:\nRevise los antecedentes adjuntos.',
                      'declarada no admisible automáticamente', f'/postulacionmenu/{p.concurso_id}'):
            self.assertIn(texto, mensaje.body)
        self.assertNotIn('doc13', mensaje.body)  # never the JSON key


@AJUSTES_CORREO
class CP29_correos_de_resultado(TestCase):
    """El resultado de admisibilidad, cuando se define (revisor o vencimiento del plazo), y la anulación."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='vecino@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                                  is_inspector=True)
        self.jefe = User.objects.create_user(username='jefe', email='j@example.com', password='x', rut='4',
                                             is_inspector=True, can_create_admins=True)
        self.concurso = concurso_abierto()

    def _evaluar(self, p, accion, comentarios=''):
        client = APIClient()
        client.force_authenticate(self.inspector)
        with self.captureOnCommitCallbacks(execute=True):
            response = client.post(f'/api/postulaciones/{p.id}/evaluate/',
                                   {'accion': accion, 'comentarios': comentarios}, format='json')
        self.assertEqual(response.status_code, 200, response.content)
        return mail.outbox[0]

    def test_admisible(self):
        p = postulacion_completa(self.vecino, self.concurso, estado=estados.EN_REVISION)
        mensaje = self._evaluar(p, estados.DECLARAR_ADMISIBLE)
        self.assertEqual(mensaje.subject, f'Postulación admisible - Postulación {p.codigo_folio}')
        self.assertIn('Estado: Admisible', mensaje.body)
        self.assertIn('Fecha de la decisión:', mensaje.body)
        self.assertIn('no significa que la subvención haya sido aprobada', mensaje.body)

    def test_no_admisible(self):
        p = postulacion_completa(self.vecino, self.concurso, estado=estados.EN_REVISION)
        mensaje = self._evaluar(p, estados.DECLARAR_NO_ADMISIBLE, 'Falta el certificado de vigencia')
        self.assertEqual(mensaje.subject, f'Postulación no admisible - Postulación {p.codigo_folio}')
        self.assertIn('Estado: No admisible\n', mensaje.body)
        self.assertIn('Motivo:\nFalta el certificado de vigencia', mensaje.body)

    def test_no_admisible_por_plazo_vencido_lo_avisa_el_proceso_automatico(self):
        # The demo data asks for corrections one day after the envío: 16 days ago
        p = postulacion_completa(self.vecino, self.concurso, estado=estados.REQUIERE_SUBSANACION,
                                 fecha_envio=timezone.now() - timedelta(days=17))
        with self.captureOnCommitCallbacks(execute=True):
            call_command('expire_subsanaciones', stdout=io.StringIO())
        mensaje = mail.outbox[0]
        self.assertEqual(mensaje.subject, f'Postulación no admisible por plazo vencido - Postulación {p.codigo_folio}')
        self.assertIn('Estado: No admisible por plazo vencido', mensaje.body)
        self.assertIn('automáticamente por el sistema', mensaje.body)
        self.assertEqual(NotificacionCorreo.objects.get(postulacion=p, es_cuenta=True).tipo, 'no_admisible_plazo')

    def test_anulada_y_cambios_que_no_envian_correo(self):
        enviada = postulacion_completa(self.vecino, self.concurso, estado=estados.ENVIADA)
        client = APIClient()
        client.force_authenticate(self.jefe)
        with self.captureOnCommitCallbacks(execute=True):
            response = client.post(f'/api/postulaciones/{enviada.id}/anular/', {'motivo': 'Postulación duplicada'},
                                   format='json')
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(mail.outbox[0].subject, f'Postulación anulada - Postulación {enviada.codigo_folio}')
        self.assertIn('Estado: Anulada', mail.outbox[0].body)
        self.assertIn('Motivo:\nPostulación duplicada', mail.outbox[0].body)

        # A draft that was never sent, annulled; and a review that starts: no email
        otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='5')
        borrador = crear_postulacion(otro, self.concurso)[0]
        cambiar_estado(borrador, estados.ANULADA, self.jefe, motivo='Duplicada')
        tercero = User.objects.create_user(username='tercero', email='t@example.com', password='x', rut='6')
        en_espera = postulacion_completa(tercero, self.concurso, estado=estados.ENVIADA)
        cambiar_estado(en_espera, estados.EN_REVISION, self.inspector)
        self.assertFalse(NotificacionCorreo.objects.filter(postulacion__in=[borrador, en_espera]).exists())


@AJUSTES_CORREO
class CP30_servidor_de_correo_caido(TransactionTestCase):
    """
    El servidor de correo falla: el cambio de estado se guarda igual, la
    petición responde 200 y el correo queda en cola hasta que se pueda enviar,
    una sola vez. Commits reales (TransactionTestCase).
    """

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='vecino@example.com', password='x', rut='1')
        self.concurso = concurso_abierto()
        self.postulacion = postulacion_completa(self.vecino, self.concurso)

    def _enviar(self):
        return enviar_postulacion(self.vecino, self.concurso)

    @staticmethod
    def _vence_la_espera():
        NotificacionCorreo.objects.update(proximo_intento=timezone.now() - timedelta(seconds=1))

    def test_servidor_caido_y_luego_recuperado(self):
        BackendCaido.intentados = []
        with override_settings(EMAIL_BACKEND='backend.test_casos_prueba.BackendCaido'), \
                self.assertLogs('backend.correo', 'WARNING'):
            response = self._enviar()
        self.assertEqual(response.status_code, 200, response.content)
        p = self.postulacion
        p.refresh_from_db()
        self.assertEqual(p.estado, estados.ENVIADA)
        self.assertTrue(p.historial.filter(estado_nuevo=estados.ENVIADA).exists())
        self.assertTrue(ComprobanteEnvio.objects.filter(postulacion=p).exists())
        cuenta, institucion = NotificacionCorreo.objects.order_by('id')
        self.assertEqual((cuenta.estado_envio, cuenta.intentos), ('pendiente', 1))
        self.assertIn('ConnectionRefusedError', cuenta.ultimo_error)
        self.assertAlmostEqual(cuenta.proximo_intento - timezone.now(), timedelta(minutes=1),
                               delta=timedelta(seconds=15))
        # The server can't be reached: the other email waits for the next pass without spending an attempt
        self.assertEqual((institucion.estado_envio, institucion.intentos), ('pendiente', 0))
        self.assertEqual(mail.outbox, [])

        self._vence_la_espera()
        self.assertEqual(correo.entregar()['enviados'], 2)  # the server is back
        self.assertEqual(correo.entregar()['enviados'], 0)  # and each email went out once
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(set(NotificacionCorreo.objects.values_list('estado_envio', flat=True)), {'enviado'})
        # The retry carries the Message-ID of the failed attempt: a duplicate could be grouped
        self.assertEqual(BackendCaido.intentados, [mail.outbox[0].extra_headers['Message-ID']])

    def test_sin_envio_inmediato_la_peticion_no_espera_al_servidor(self):
        BackendCaido.llamadas = 0
        with override_settings(CORREO_ENVIO_INMEDIATO=False, EMAIL_BACKEND='backend.test_casos_prueba.BackendCaido'):
            self.assertEqual(self._enviar().status_code, 200)
        self.assertEqual(BackendCaido.llamadas, 0)  # what Docker does: only the scheduler sends
        self.assertEqual(set(NotificacionCorreo.objects.values_list('estado_envio', 'intentos')), {('pendiente', 0)})
        call_command('tareas_programadas', '--una-vez', stdout=io.StringIO())
        self.assertEqual(len(mail.outbox), 2)

    def test_un_destinatario_rechazado_no_afecta_al_otro(self):
        with override_settings(EMAIL_BACKEND='backend.test_casos_prueba.BackendRechazaInstitucion'), \
                self.assertLogs('backend.correo', 'ERROR'):
            self.assertEqual(self._enviar().status_code, 200)
        cuenta, institucion = NotificacionCorreo.objects.order_by('id')
        self.assertEqual(cuenta.estado_envio, 'enviado')
        self.assertEqual((institucion.estado_envio, institucion.intentos), ('fallido', 1))  # 550: retrying won't help
        self.assertIn('550', institucion.ultimo_error)
        self.assertEqual([m.to for m in mail.outbox], [['vecino@example.com']])

    def test_un_error_al_preparar_el_correo_no_pierde_el_envio(self):
        with mock.patch('backend.notificaciones.construir', side_effect=KeyError('paso1')), \
                self.assertLogs('backend.notificaciones', 'ERROR'):
            self.assertEqual(self._enviar().status_code, 200)
        self.postulacion.refresh_from_db()
        self.assertEqual(self.postulacion.estado, estados.ENVIADA)
        fila = NotificacionCorreo.objects.get()
        self.assertEqual((fila.estado_envio, fila.es_cuenta, fila.cuerpo), ('fallido', True, ''))
        self.assertIn('Error al preparar el correo', fila.ultimo_error)
        self.assertEqual(correo.reencolar([fila.pk]), 0)  # nothing to resend: it was never written

    def test_una_falla_despues_del_commit_no_responde_500(self):
        # A broken mail configuration fails after the commit: it's logged, the answer is still 200
        with override_settings(EMAIL_BACKEND='backend.no_existe.Backend'), \
                self.assertLogs('django.db.backends.base', 'ERROR'):
            response = self._enviar()
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(set(NotificacionCorreo.objects.values_list('estado_envio', 'intentos')), {('pendiente', 0)})

    def test_agotados_los_intentos_queda_fallido(self):
        with override_settings(EMAIL_BACKEND='backend.test_casos_prueba.BackendCaido', CORREO_MAX_INTENTOS=2), \
                self.assertLogs('backend.correo', 'WARNING'):
            self._enviar()
            self._vence_la_espera()
            correo.entregar()
        cuenta = NotificacionCorreo.objects.get(es_cuenta=True)
        self.assertEqual((cuenta.estado_envio, cuenta.intentos), ('fallido', 2))

    def test_los_correos_viejos_se_descartan_y_se_pueden_reenviar_a_mano(self):
        with override_settings(CORREO_ENVIO_INMEDIATO=False):
            self._enviar()
        hace_6_dias = timezone.now() - timedelta(days=6)  # e.g. pending in a backup restored a week later
        NotificacionCorreo.objects.update(creado=hace_6_dias, proximo_intento=hace_6_dias)
        with self.assertLogs('backend.correo', 'WARNING'):
            self.assertEqual(correo.entregar()['descartados'], 2)
        self.assertEqual(mail.outbox, [])
        fila = NotificacionCorreo.objects.get(es_cuenta=True)
        self.assertEqual(fila.estado_envio, 'descartado')
        salida = io.StringIO()
        call_command('enviar_correos', '--reintentar', str(fila.pk), stdout=salida)
        self.assertIn('Enviados: 1', salida.getvalue())
        self.assertEqual([m.to for m in mail.outbox], [['vecino@example.com']])

    def test_si_el_cambio_se_revierte_no_queda_correo(self):
        otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='2')
        inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                             is_inspector=True)
        p = postulacion_completa(otro, concurso_abierto(), estado=estados.EN_REVISION)
        with self.assertRaises(RuntimeError):
            with transaction.atomic():
                cambiar_estado(p, estados.ADMISIBLE, inspector)
                # Written together with the change...
                self.assertEqual(NotificacionCorreo.objects.filter(postulacion=p).count(), 2)
                raise RuntimeError('algo falla después, en la misma transacción')
        # ...and gone with it
        p.refresh_from_db()
        self.assertEqual(p.estado, estados.EN_REVISION)
        self.assertFalse(NotificacionCorreo.objects.filter(postulacion=p).exists())
        self.assertEqual(mail.outbox, [])


@AJUSTES_CORREO
class CP31_dos_remitentes_no_duplican(TransactionTestCase):
    """Dos procesos enviando la cola a la vez: cada correo sale una sola vez (solo PostgreSQL)."""

    def test_cada_correo_sale_una_vez(self):
        solo_postgres()
        vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        p = crear_postulacion(vecino, concurso_abierto(), estado=estados.ENVIADA)[0]
        for i in range(8):
            NotificacionCorreo.objects.create(postulacion=p, tipo=NotificacionCorreo.COMPROBANTE_ENVIO,
                                              destinatario=f'd{i}@example.com', asunto='Asunto', cuerpo='Cuerpo')
        BackendLento.enviados, BackendLento.hilos = [], set()
        BackendLento.primer_envio = threading.Barrier(2)  # both senders get rows: they really compete
        self.addCleanup(setattr, BackendLento, 'primer_envio', None)
        with override_settings(EMAIL_BACKEND='backend.test_casos_prueba.BackendLento'):
            en_hilos(correo.entregar, correo.entregar)
        enviados = [message_id for message_id, _ in BackendLento.enviados]
        self.assertEqual(len(enviados), 8)
        self.assertEqual(len(set(enviados)), 8)
        self.assertEqual(len({hilo for _, hilo in BackendLento.enviados}), 2)  # both took part
        self.assertEqual(NotificacionCorreo.objects.filter(estado_envio=NotificacionCorreo.ENVIADO).count(), 8)
