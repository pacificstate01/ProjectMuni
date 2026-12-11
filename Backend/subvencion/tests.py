from django.test import TestCase

from backend import estados

# Create your tests here.


class ArchivosPrivadosTestCase(TestCase):
    """Uploads are stored as private paths and only served through signed, expiring URLs."""

    def setUp(self):
        import tempfile
        from django.test import override_settings
        from django.utils import timezone
        from django.contrib.auth import get_user_model
        from rest_framework.test import APIClient
        from backend.models import Concurso, Postulacion
        from subvencion.models import Form2ASubmission

        self._media = tempfile.TemporaryDirectory()
        self._override = override_settings(
            MEDIA_ROOT=self._media.name,
            STORAGES={'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
                      'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'}},
        )
        self._override.enable()

        User = get_user_model()
        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='2')
        self.concurso = Concurso.objects.create(
            nombre='Concurso', descripcion='Test', estado='activo',
            fecha_apertura=timezone.now() - timezone.timedelta(days=1),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        self.form = Form2ASubmission.objects.create(
            postulacion=Postulacion.objects.create(usuario=self.vecino, concurso=self.concurso))
        self.otro_form = Form2ASubmission.objects.create(
            postulacion=Postulacion.objects.create(usuario=self.otro, concurso=self.concurso))

    def tearDown(self):
        self._override.disable()
        self._media.cleanup()

    def _subir(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        self.client.force_authenticate(self.vecino)
        return self.client.patch(f'/api/subvencion/form2a/{self.form.id}/',
                                 {'doc1': SimpleUploadedFile('cedula.pdf', b'%PDF-1.4 privado')}, format='multipart')

    def test_se_guarda_ruta_y_se_entrega_url_firmada(self):
        self.assertEqual(self._subir().status_code, 200)
        self.form.refresh_from_db()
        ruta = self.form.paso6_data['doc1']
        self.assertTrue(ruta.startswith(f'uploads/concurso_{self.concurso.id}/form2a_user_{self.vecino.id}/'))

        url = self.client.get(f'/api/subvencion/form2a/{self.form.id}/').data['paso6_data']['doc1']
        self.assertIn('/api/subvencion/archivos/', url)
        self.assertTrue(url.endswith('.pdf'))

        self.client.force_authenticate(None)  # the signed link works on its own
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(b''.join(response.streaming_content), b'%PDF-1.4 privado')
        self.assertEqual(response['X-Content-Type-Options'], 'nosniff')

    def test_url_manipulada_o_vencida_es_rechazada(self):
        from unittest import mock
        from subvencion import archivos
        self._subir()
        url = self.client.get(f'/api/subvencion/form2a/{self.form.id}/').data['paso6_data']['doc1']
        self.client.force_authenticate(None)

        otra_ruta = f'uploads/concurso_{self.concurso.id}/form2a_user_{self.otro.id}/doc1_{self.otro_form.id}.pdf'
        manipulada = url.split('uploads/')[0] + otra_ruta
        self.assertEqual(self.client.get(manipulada).status_code, 403)

        with mock.patch.object(archivos, 'URL_MAX_AGE', -1):
            self.assertEqual(self.client.get(url).status_code, 403)

    def test_no_se_puede_apuntar_a_archivos_ajenos(self):
        import json
        ajena = f'/media/uploads/concurso_{self.concurso.id}/form2a_user_{self.otro.id}/doc1_{self.otro_form.id}.pdf'
        propia = f'uploads/concurso_{self.concurso.id}/form2a_user_{self.vecino.id}/doc2_{self.form.id}.pdf'
        self.client.force_authenticate(self.vecino)
        self.client.patch(f'/api/subvencion/form2a/{self.form.id}/',
                          {'paso6_data': json.dumps({'doc1': ajena, 'doc2': f'http://viejo/media/{propia}'})},
                          format='multipart')
        self.form.refresh_from_db()
        self.assertEqual(self.form.paso6_data['doc1'], '')
        self.assertEqual(self.form.paso6_data['doc2'], propia)  # legacy URL normalized to its path


class EnvioForm2BTestCase(TestCase):
    """Form 2B must be submittable with the keys the Formulario2B1..7 steps actually store."""

    def test_envio_con_campos_del_frontend(self):
        import json
        from django.contrib.auth import get_user_model
        from django.utils import timezone
        from rest_framework.test import APIClient
        from backend.models import Concurso

        user = get_user_model().objects.create_user(username='vecino', email='v@example.com', password='x')
        concurso = Concurso.objects.create(
            nombre='Concurso', descripcion='Test', estado='activo',
            fecha_apertura=timezone.now() - timezone.timedelta(days=1),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        pasos = {
            'paso1_data': {'titulo': 'Proyecto de prueba', 'pregunta1': 'a' * 30, 'pregunta2': 'b' * 30,
                           'pregunta3': 'c' * 30, 'pregunta4': 'd' * 30},
            'paso2_data': {'objetivoGeneral': 'Objetivo general del proyecto', 'objetivosEspecificos': ['Objetivo específico uno']},
            'paso3_data': {'numeroBeneficiariosDirectos': '40', 'caracteristicasBeneficiariosDirectos': 'x' * 30,
                           'numeroBeneficiariosIndirectos': '120', 'caracteristicasBeneficiariosIndirectos': 'y' * 30},
            'paso4_data': {'criteriosSeleccionados': ['genero'], 'accionGenero': 'Acción de género del proyecto'},
            'paso5_data': {'actividades': [{'actividad': 'Taller inicial', 'fechaInicio': '2026-11',
                                            'fechaTermino': '2026-12', 'responsable': 'Directiva'}],
                           'planDifusion': {'registroFotografico': 'Fotos de cada taller y del cierre',
                                            'mediosDifusion': 'Redes sociales de la junta de vecinos',
                                            'hitoComunicacional': 'Ceremonia de cierre con los vecinos'}},
            'paso6_data': {'resultados': [{'resultado': 'Resultado esperado', 'nivelExito': '80',
                                           'mediosVerificacion': 'Lista de asistencia'}]},
            'paso7_data': {'presupuesto': [{'categoria': 'Materiales', 'items': [
                {'detalle': 'Resmas', 'cantidad': '10', 'precioUnitario': '5000', 'valorTotal': '50000'}]}],
                'incluyeServiciosHonorarios': False},
        }
        from backend.models import Postulacion
        from subvencion.models import Form2ASubmission
        Form2ASubmission.objects.create(postulacion=Postulacion.objects.create(usuario=user, concurso=concurso),
                                        paso4_data={'monto_total': '50.000'})
        client = APIClient()
        client.force_authenticate(user)
        response = client.post('/api/subvencion/form2b/', {
            'concurso': concurso.id, 'estado': estados.ENVIADA, **{k: json.dumps(v) for k, v in pasos.items()},
        })
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(response.data['completado'])
        self.assertFalse(response.data['editable'])
        self.assertEqual(response.data['postulacion_estado'], estados.BORRADOR)
