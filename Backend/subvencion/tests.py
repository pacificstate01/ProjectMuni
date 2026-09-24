from django.test import TestCase

# Create your tests here.


class ArchivosPrivadosTestCase(TestCase):
    """Uploads are stored as private paths and only served through signed, expiring URLs."""

    def setUp(self):
        import tempfile
        from django.test import override_settings
        from django.utils import timezone
        from django.contrib.auth import get_user_model
        from rest_framework.test import APIClient
        from backend.models import Concurso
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
        self.form = Form2ASubmission.objects.create(user=self.vecino, concurso=self.concurso, estado='borrador')
        self.otro_form = Form2ASubmission.objects.create(user=self.otro, concurso=self.concurso, estado='borrador')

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
