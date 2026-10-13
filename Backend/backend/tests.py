from django.test import TestCase
from django.utils import timezone
from django.contrib.auth import get_user_model
from backend.models import Concurso, Postulacion

User = get_user_model()

class PostulacionFolioTestCase(TestCase):
    def setUp(self):
        # Create a test user
        self.user = User.objects.create_user(
            username='testuser',
            email='testuser@example.com',
            password='password123',
            rut='12.345.678-9',
            primer_nombre='Test',
            primer_apellido='User'
        )
        
        # Create an ordinario concurso
        self.concurso_ordinario = Concurso.objects.create(
            nombre='Concurso Ordinario Test',
            descripcion='Test',
            tipo='ordinario',
            estado='activo',
            fecha_apertura=timezone.now(),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
            creado_por=self.user
        )
        
        # Create an extraordinario concurso
        self.concurso_extraordinario = Concurso.objects.create(
            nombre='Concurso Extraordinario Test',
            descripcion='Test',
            tipo='extraordinario',
            estado='activo',
            fecha_apertura=timezone.now(),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
            creado_por=self.user
        )

    def test_folio_generation_ordinario(self):
        # Generate folio manually like the view does
        folio1 = Postulacion.generate_folio(self.concurso_ordinario)
        
        postulacion1 = Postulacion.objects.create(
            usuario=self.user,
            concurso=self.concurso_ordinario,
            codigo_folio=folio1
        )
        
        # Determine expected prefix
        now = timezone.now()
        year_suffix = now.strftime('%y')
        month_suffix = now.strftime('%m')
        expected_prefix = f"PO{year_suffix}{month_suffix}"
        
        # Verify first code is 001
        self.assertEqual(postulacion1.codigo_folio, f"{expected_prefix}001")
        
        # Create second user to allow a second postulacion to the same concurso
        user2 = User.objects.create_user(
            username='testuser2',
            email='testuser2@example.com',
            password='password123',
            rut='98.765.432-1'
        )
        
        folio2 = Postulacion.generate_folio(self.concurso_ordinario)
        postulacion2 = Postulacion.objects.create(
            usuario=user2,
            concurso=self.concurso_ordinario,
            codigo_folio=folio2
        )
        
        # Verify second code is 002
        self.assertEqual(postulacion2.codigo_folio, f"{expected_prefix}002")

    def test_folio_generation_extraordinario(self):
        # Generate folio manually like the view does
        folio1 = Postulacion.generate_folio(self.concurso_extraordinario)
        
        postulacion1 = Postulacion.objects.create(
            usuario=self.user,
            concurso=self.concurso_extraordinario,
            codigo_folio=folio1
        )
        
        # Determine expected prefix
        now = timezone.now()
        year_suffix = now.strftime('%y')
        month_suffix = now.strftime('%m')
        expected_prefix = f"PE{year_suffix}{month_suffix}"
        
        # Verify first code is 001
        self.assertEqual(postulacion1.codigo_folio, f"{expected_prefix}001")
        
        # Create second user
        user2 = User.objects.create_user(
            username='testuser2',
            email='testuser2@example.com',
            password='password123',
            rut='98.765.432-1'
        )
        
        folio2 = Postulacion.generate_folio(self.concurso_extraordinario)
        postulacion2 = Postulacion.objects.create(
            usuario=user2,
            concurso=self.concurso_extraordinario,
            codigo_folio=folio2
        )
        
        # Verify second code is 002
        self.assertEqual(postulacion2.codigo_folio, f"{expected_prefix}002")


class SubsanacionPorCampoTestCase(TestCase):
    """Reviewer flags specific fields; during subsanación the applicant can only change those."""

    def setUp(self):
        from rest_framework.test import APIClient
        from subvencion.models import Form2ASubmission, Form2BSubmission

        self.client = APIClient()
        self.postulante = User.objects.create_user(
            username='vecino', email='vecino@example.com', password='password123', rut='11.111.111-1',
            primer_nombre='Vecino', primer_apellido='Test',
        )
        self.revisor = User.objects.create_user(
            username='revisor', email='revisor@example.com', password='password123', rut='22.222.222-2',
            primer_nombre='Revisor', primer_apellido='Test',
        )
        self.revisor.is_inspector = True
        self.revisor.save()

        self.concurso = Concurso.objects.create(
            nombre='Concurso', descripcion='Test', estado='activo',
            fecha_apertura=timezone.now(), fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        self.postulacion = Postulacion.objects.create(
            usuario=self.postulante, concurso=self.concurso, estado='revisando',
        )
        self.form2a = Form2ASubmission.objects.create(
            user=self.postulante, concurso=self.concurso, estado='revisando',
            paso2_data={'nombre': 'Juan Pérez', 'rut': '11.111.111-1', 'rut_body': '11.111.111', 'rut_dv': '1'},
        )
        self.form2b = Form2BSubmission.objects.create(
            user=self.postulante, concurso=self.concurso, estado='revisando',
        )
        self.url = f'/api/postulaciones/{self.postulacion.id}/solicitar-correccion/'

    def _solicitar(self, observaciones):
        self.client.force_authenticate(self.revisor)
        return self.client.post(self.url, {'comentarios': 'Revisar RUT', 'observaciones': observaciones}, format='json')

    def test_postulante_no_puede_solicitar_correccion(self):
        self.client.force_authenticate(self.postulante)
        response = self.client.post(self.url, {'unlock_form2a': True}, format='json')
        self.assertEqual(response.status_code, 403)
        self.postulacion.refresh_from_db()
        self.assertEqual(self.postulacion.estado, 'revisando')

    def test_solicitar_correccion_guarda_campos_y_desbloquea_solo_ese_formulario(self):
        response = self._solicitar({'form2a': {'paso2': {'rut': 'DV no coincide'}}})
        self.assertEqual(response.status_code, 200)

        self.postulacion.refresh_from_db()
        self.form2a.refresh_from_db()
        self.form2b.refresh_from_db()
        self.assertEqual(self.postulacion.estado, 'subsanacion')
        observacion = self.postulacion.observaciones_campos['form2a']['paso2']['rut']
        self.assertEqual(observacion['motivo'], 'DV no coincide')
        self.assertEqual(observacion['valor_anterior']['rut'], '11.111.111-1')
        self.assertEqual(observacion['valor_anterior']['rut_dv'], '1')
        self.assertEqual(self.form2a.estado, 'subsanacion')
        self.assertEqual(self.form2b.estado, 'revisando')

    def test_campo_inexistente_es_rechazado(self):
        response = self._solicitar({'form2a': {'paso2': {'no_existe': ''}}})
        self.assertEqual(response.status_code, 400)
        self.postulacion.refresh_from_db()
        self.assertEqual(self.postulacion.estado, 'revisando')

    def test_postulante_solo_puede_modificar_campos_observados(self):
        import json
        self._solicitar({'form2a': {'paso2': {'rut': ''}}})

        self.client.force_authenticate(self.postulante)
        response = self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id,
            'estado': 'borrador',
            'paso2_data': json.dumps({
                'nombre': 'Nombre Cambiado', 'rut': '12.345.678-5', 'rut_body': '12.345.678', 'rut_dv': '5',
                'campo_nuevo': 'x',
            }),
        })
        self.assertIn(response.status_code, (200, 201), response.content)

        self.form2a.refresh_from_db()
        self.assertEqual(self.form2a.paso2_data['rut'], '12.345.678-5')
        self.assertEqual(self.form2a.paso2_data['rut_dv'], '5')
        self.assertEqual(self.form2a.paso2_data['nombre'], 'Juan Pérez')
        self.assertNotIn('campo_nuevo', self.form2a.paso2_data)

    def test_formulario_expone_campos_observados_al_postulante(self):
        self._solicitar({'form2a': {'paso2': {'rut': 'DV no coincide'}}})

        self.client.force_authenticate(self.postulante)
        response = self.client.get(f'/api/subvencion/form2a/{self.form2a.id}/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['campos_observados'], {'paso2': {'rut': {'motivo': 'DV no coincide'}}})


class SeguridadPermisosTestCase(TestCase):
    """Production-readiness rules: who can delete, edit and upload what."""

    def setUp(self):
        from rest_framework.test import APIClient
        from subvencion.models import Form2ASubmission

        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='2')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        self.inspector.is_inspector = True  # created from the app: no is_staff
        self.inspector.save()
        self.jefe = User.objects.create_user(username='jefe', email='j@example.com', password='x', rut='4')
        self.jefe.is_inspector = True
        self.jefe.can_create_admins = True
        self.jefe.save()

        self.concurso = Concurso.objects.create(
            nombre='Concurso', descripcion='Test', estado='activo',
            fecha_apertura=timezone.now(), fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        self.postulacion = Postulacion.objects.create(usuario=self.vecino, concurso=self.concurso, estado='aprobada')
        self.form2a = Form2ASubmission.objects.create(
            user=self.vecino, concurso=self.concurso, estado='borrador', paso2_data={'nombre': 'Juan'},
        )

    def test_postulante_no_puede_borrar_ni_editar_postulacion(self):
        self.client.force_authenticate(self.vecino)
        url = f'/api/postulaciones/{self.postulacion.id}/'
        self.assertEqual(self.client.delete(url).status_code, 405)
        self.assertEqual(self.client.patch(url, {'form2a_completado': False}, format='json').status_code, 405)
        self.assertEqual(self.client.post('/api/postulaciones/', {'concurso': self.concurso.id}, format='json').status_code, 405)
        self.assertTrue(Postulacion.objects.filter(id=self.postulacion.id).exists())

    def test_solo_jefe_borra_concursos_y_sin_postulaciones(self):
        vacio = Concurso.objects.create(
            nombre='Vacío', descripcion='Test', estado='borrador',
            fecha_apertura=timezone.now(), fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        self.client.force_authenticate(self.inspector)
        self.assertEqual(self.client.delete(f'/api/concursos/{vacio.id}/').status_code, 403)

        self.client.force_authenticate(self.jefe)
        self.assertEqual(self.client.delete(f'/api/concursos/{self.concurso.id}/').status_code, 400)
        self.assertTrue(Postulacion.objects.filter(id=self.postulacion.id).exists())
        self.assertEqual(self.client.delete(f'/api/concursos/{vacio.id}/').status_code, 204)

    def test_inspector_sin_is_staff_puede_leer_formularios(self):
        self.client.force_authenticate(self.inspector)
        response = self.client.get(f'/api/subvencion/form2a/{self.form2a.id}/')
        self.assertEqual(response.status_code, 200)

    def test_revisor_no_puede_editar_ni_borrar_formularios(self):
        for user in (self.inspector, self.jefe):
            self.client.force_authenticate(user)
            url = f'/api/subvencion/form2a/{self.form2a.id}/'
            self.assertEqual(self.client.patch(url, {'paso2_data': {'nombre': 'X'}}, format='json').status_code, 403)
            self.assertEqual(self.client.delete(url).status_code, 403)
            response = self.client.post('/api/subvencion/form2a/', {'concurso': self.concurso.id, 'estado': 'borrador'}, format='json')
            self.assertEqual(response.status_code, 403)
        self.form2a.refresh_from_db()
        self.assertEqual(self.form2a.paso2_data['nombre'], 'Juan')

    def test_postulante_no_ve_formularios_ajenos(self):
        self.client.force_authenticate(self.otro)
        self.assertEqual(self.client.get(f'/api/subvencion/form2a/{self.form2a.id}/').status_code, 404)

    def _upload(self, field_name, filename, content=b'%PDF-1.4 test'):
        from django.core.files.uploadedfile import SimpleUploadedFile
        self.client.force_authenticate(self.vecino)
        return self.client.patch(
            f'/api/subvencion/form2a/{self.form2a.id}/',
            {field_name: SimpleUploadedFile(filename, content)},
            format='multipart',
        )

    def test_subida_rechaza_rutas_formatos_y_tamano(self):
        from unittest import mock
        with mock.patch('subvencion.views.guardar_archivo', return_value='/media/x.pdf') as guardar:
            self.assertEqual(self._upload('../../form2a_user_99/doc1', 'a.pdf').status_code, 400)
            self.assertEqual(self._upload('doc1', 'script.html').status_code, 400)
            self.assertEqual(self._upload('doc1', 'grande.pdf', b'0' * (10 * 1024 * 1024 + 1)).status_code, 400)
            guardar.assert_not_called()

            self.assertEqual(self._upload('doc1', 'ok.pdf').status_code, 200)
            guardar.assert_called_once()


class ReglasDeNegocioTestCase(TestCase):
    """Dates, folio, submission prerequisites, evaluation transitions and subsanación deadline."""

    def setUp(self):
        from rest_framework.test import APIClient
        from subvencion.models import Form2ASubmission, Form2BSubmission

        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        self.inspector.is_inspector = True
        self.inspector.save()

        now = timezone.now()
        self.concurso = Concurso.objects.create(
            nombre='Abierto', descripcion='Test', estado='activo', tipo='ordinario',
            fecha_apertura=now - timezone.timedelta(days=1), fecha_cierre=now + timezone.timedelta(days=10),
        )
        self.form2a = Form2ASubmission.objects.create(user=self.vecino, concurso=self.concurso, estado='enviada')
        self.form2b = Form2BSubmission.objects.create(user=self.vecino, concurso=self.concurso, estado='enviada')

    @property
    def postulacion(self):
        return Postulacion.objects.get(usuario=self.vecino, concurso=self.concurso)

    def _crear_postulacion(self, **kwargs):
        return Postulacion.objects.create(usuario=self.vecino, concurso=self.concurso, **kwargs)

    def _submit(self):
        self.client.force_authenticate(self.vecino)
        return self.client.post('/api/postulaciones/submit_postulacion/', {'concurso_id': self.concurso.id}, format='json')

    def _cerrar_concurso(self):
        self.concurso.fecha_cierre = timezone.now() - timezone.timedelta(minutes=1)
        self.concurso.save()

    def test_envio_asigna_folio(self):
        response = self._submit()
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(self.postulacion.estado, 'enviada')
        self.assertTrue(self.postulacion.codigo_folio.startswith('PO'))
        self.assertEqual(response.data['codigo_folio'], self.postulacion.codigo_folio)

    def test_envio_desde_borrador_existente_asigna_folio(self):
        self._crear_postulacion(estado='borrador')
        self.assertEqual(self._submit().status_code, 200)
        self.assertTrue(self.postulacion.codigo_folio)

    def test_no_se_puede_postular_con_concurso_cerrado(self):
        self._cerrar_concurso()
        self.assertEqual(self._submit().status_code, 400)
        self.concurso.fecha_cierre = timezone.now() + timezone.timedelta(days=1)
        self.concurso.estado = 'finalizado'
        self.concurso.save()
        self.assertEqual(self._submit().status_code, 400)
        self.assertFalse(Postulacion.objects.filter(usuario=self.vecino).exists())

    def test_no_se_puede_postular_con_formulario_en_borrador(self):
        self.form2b.estado = 'borrador'
        self.form2b.save()
        response = self._submit()
        self.assertEqual(response.status_code, 400)
        self.assertIn('F-2.B', response.data['error'])

    def test_formularios_no_se_guardan_con_concurso_cerrado(self):
        import json
        self.form2a.estado = 'borrador'
        self.form2a.save()
        self._cerrar_concurso()
        self.client.force_authenticate(self.vecino)
        response = self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id, 'estado': 'borrador', 'paso1_data': json.dumps({'institucion': 'X'}),
        })
        self.assertEqual(response.status_code, 400)

    def test_subsanacion_permitida_despues_del_cierre_pero_no_vencida(self):
        self._submit()
        folio = self.postulacion.codigo_folio
        self.client.force_authenticate(self.inspector)
        self.client.post(f'/api/postulaciones/{self.postulacion.id}/solicitar-correccion/',
                         {'unlock_form2a': True, 'comentarios': 'Corregir'}, format='json')
        self._cerrar_concurso()

        # The unlocked form must be re-sent before re-submitting
        response = self._submit()
        self.assertEqual(response.status_code, 400)
        self.assertIn('F-2.A', response.data['error'])

        self.form2a.refresh_from_db()
        self.form2a.estado = 'enviada'
        self.form2a.save()
        self.assertEqual(self._submit().status_code, 200)
        self.assertEqual(self.postulacion.codigo_folio, folio)  # the folio doesn't change on re-submission

    def test_subsanacion_vencida_no_se_puede_reenviar(self):
        self._crear_postulacion(estado='subsanacion', fecha_subsanacion=timezone.now() - timezone.timedelta(days=16))
        response = self._submit()
        self.assertEqual(response.status_code, 400)
        self.assertIn('plazo', response.data['error'])

    def test_comando_vencimiento_rechaza_y_bloquea_formularios(self):
        from django.core.management import call_command
        from io import StringIO
        self._crear_postulacion(estado='subsanacion', fecha_subsanacion=timezone.now() - timezone.timedelta(days=16))
        self.form2a.estado = 'subsanacion'
        self.form2a.save()
        call_command('expire_subsanaciones', stdout=StringIO())
        self.form2a.refresh_from_db()
        self.assertEqual(self.postulacion.estado, 'rechazada')
        self.assertEqual(self.form2a.estado, 'rechazada')

    def _evaluar(self, accion, comentarios=''):
        self.client.force_authenticate(self.inspector)
        return self.client.post(f'/api/postulaciones/{self.postulacion.id}/evaluate/',
                                {'accion': accion, 'comentarios': comentarios}, format='json')

    def test_evaluacion_respeta_estados_y_registra_revisor(self):
        # A borrador can't be approved
        borrador = self._crear_postulacion(estado='borrador')
        self.assertEqual(self._evaluar('aprobar').status_code, 400)

        self._submit()
        self.assertEqual(self.postulacion.id, borrador.id)
        self.assertEqual(self._evaluar('rechazar').status_code, 400)  # reason required
        self.assertEqual(self._evaluar('aprobar').status_code, 200)
        self.assertEqual(self.postulacion.estado, 'aprobada')
        self.assertEqual(self.postulacion.evaluado_por, self.inspector)
        self.assertIsNotNone(self.postulacion.fecha_evaluacion)

        # A decided postulación can't be reopened or changed
        self.assertEqual(self._evaluar('iniciar_revision').status_code, 400)
        self.assertEqual(self._evaluar('rechazar', 'x').status_code, 400)


class NotificacionesYExportacionTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        from subvencion.models import Form2ASubmission, Form2BSubmission

        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='vecino@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        self.inspector.is_inspector = True
        self.inspector.save()
        now = timezone.now()
        self.concurso = Concurso.objects.create(
            nombre='Concurso', descripcion='Test', estado='activo',
            fecha_apertura=now - timezone.timedelta(days=1), fecha_cierre=now + timezone.timedelta(days=10),
        )
        Form2ASubmission.objects.create(user=self.vecino, concurso=self.concurso, estado='enviada',
                                        paso1_data={'correo': 'institucion@example.com'})
        Form2BSubmission.objects.create(user=self.vecino, concurso=self.concurso, estado='enviada')

    def test_correos_de_comprobante_y_resultado(self):
        from django.core import mail
        self.client.force_authenticate(self.vecino)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post('/api/postulaciones/submit_postulacion/', {'concurso_id': self.concurso.id}, format='json')
        postulacion = Postulacion.objects.get(usuario=self.vecino)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(postulacion.codigo_folio, mail.outbox[0].subject)
        self.assertEqual(set(mail.outbox[0].to), {'vecino@example.com', 'institucion@example.com'})

        self.client.force_authenticate(self.inspector)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(f'/api/postulaciones/{postulacion.id}/evaluate/',
                             {'accion': 'rechazar', 'comentarios': 'Falta documentación'}, format='json')
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn('rechazada', mail.outbox[1].subject)
        self.assertIn('Falta documentación', mail.outbox[1].body)

    def test_exportacion_neutraliza_formulas(self):
        from backend.analytics import _celda
        self.assertEqual(_celda('=HYPERLINK("http://x")'), "'" + '=HYPERLINK("http://x")')
        self.assertEqual(_celda('@SUM(A1)'), "'@SUM(A1)")
        self.assertEqual(_celda('Juan Pérez'), 'Juan Pérez')
        self.assertEqual(_celda(42), 42)


class ReglasForm2ATestCase(TestCase):
    def _datos(self, **cambios):
        from datetime import date
        datos = {
            'paso1_data': {'rut': '76.354.771-K', 'correo': 'a@b.cl', 'correo_confirmacion': 'a@b.cl',
                           'certificado_fecha': date.today().isoformat()},
            'paso2_data': {'rut': '12.345.678-5', 'correo': 'r@b.cl', 'correo_confirmacion': 'r@b.cl',
                           'documento_representacion': 'uploads/x.pdf'},
            'paso4_data': {'monto_total': '1.000.000', 'programa_caja': {'enero': '600.000', 'febrero': '400.000'}},
            'paso6_data': {f'doc{n}': 'uploads/x.pdf' for n in (1, 2, 3, 4, 5, 8, 13, 14)},
        }
        for paso, valores in cambios.items():
            datos[paso] = {**datos[paso], **valores}
        return datos

    def test_datos_validos(self):
        from subvencion.reglas import errores_form2a
        self.assertEqual(errores_form2a(self._datos()), [])

    def test_reglas(self):
        from subvencion.reglas import errores_form2a
        casos = [
            ({'paso1_data': {'rut': '76.354.771-1'}}, 'RUT de la institución'),
            ({'paso1_data': {'certificado_fecha': '2020-01-01'}}, 'certificado'),
            ({'paso2_data': {'correo_confirmacion': 'otro@b.cl'}}, 'Paso 2: los correos'),
            ({'paso4_data': {'monto_total': '900.000'}}, 'programa de caja'),
            ({'paso6_data': {'doc13': ''}}, 'doc13'),
        ]
        for cambios, esperado in casos:
            errores = ' '.join(errores_form2a(self._datos(**cambios)))
            self.assertIn(esperado, errores, cambios)

    def test_documento_subido_en_la_misma_peticion_cuenta(self):
        from subvencion.reglas import errores_form2a
        self.assertEqual(errores_form2a(self._datos(paso6_data={'doc1': ''}), archivos_nuevos={'doc1'}), [])


class HealthCheckTestCase(TestCase):
    def test_ok_without_auth_and_with_unknown_host(self):
        # Docker probes as "localhost", which production's ALLOWED_HOSTS doesn't include
        response = self.client.get('/api/health/', HTTP_HOST='not-allowed.example')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'status': 'ok'})

    def test_database_down_returns_503(self):
        from unittest import mock
        with mock.patch('backend.health.connection.cursor', side_effect=Exception('db down')):
            response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 503)

    def test_other_paths_still_validate_host(self):
        response = self.client.get('/api/auth/token/', HTTP_HOST='not-allowed.example')
        self.assertEqual(response.status_code, 400)
