from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from django.contrib.auth import get_user_model
from backend.models import Concurso, HistorialEstado, Postulacion
from backend import estados

User = get_user_model()

# The email tests assume the defaults of settings.py, whatever the environment running
# them says (docker-compose sets CORREO_ENVIO_INMEDIATO=False): emails go out right
# after the commit, 10 attempts, discarded after 5 days without an attempt
AJUSTES_CORREO = override_settings(CORREO_ENVIO_INMEDIATO=True, CORREO_MAX_INTENTOS=10,
                                   CORREO_ANTIGUEDAD_MAXIMA_DIAS=5)

# F-2.A requested amount and a F-2.B budget that matches it (submission requires both to agree)
PASO4_2A_OK = {'monto_total': '50.000', 'programa_caja': {'enero': '50.000'}}
PASO7_2B_OK = {
    'presupuesto': [{'categoria': 'Materiales', 'items': [
        {'detalle': 'Resmas', 'cantidad': '10', 'precioUnitario': '5000', 'valorTotal': '50000'}]}],
    'incluyeServiciosHonorarios': False,
}
# F-2.B steps 1-6 as the screens accept them (the lengths of Formulario2B1..6.jsx)
PASOS_2B_OK = {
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
}


def crear_postulacion(usuario, concurso, estado=estados.BORRADOR, completados=True, form2a=None, form2b=None, **campos):
    """
    A postulación with its two forms. `form2a` / `form2b` are the forms' step data
    (dict) or False to leave that form unstarted. Returns (postulacion, form2a, form2b).
    """
    from subvencion.models import Form2ASubmission, Form2BSubmission
    from subvencion import datos_ejemplo
    # Coherent with the DB constraints (submission date, folio, evaluator...) for any state
    postulacion = datos_ejemplo.postulacion(
        usuario, concurso, estado, form2a_completado=completados, form2b_completado=completados, **campos,
    )
    f2a = Form2ASubmission.objects.create(postulacion=postulacion, **(form2a or {})) if form2a is not False else None
    f2b = Form2BSubmission.objects.create(postulacion=postulacion, **(form2b or {})) if form2b is not False else None
    return postulacion, f2a, f2b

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
        
        # Determine expected prefix (the month in Chile's time, like generate_folio)
        now = timezone.localtime()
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
        
        # Determine expected prefix (the month in Chile's time, like generate_folio)
        now = timezone.localtime()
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
        self.postulacion, self.form2a, self.form2b = crear_postulacion(
            self.postulante, self.concurso, estado=estados.EN_REVISION,
            form2a={'paso2_data': {'nombre': 'Juan Pérez', 'rut': '11.111.111-1', 'rut_body': '11.111.111', 'rut_dv': '1'}},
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
        self.assertEqual(self.postulacion.estado, estados.EN_REVISION)

    def test_solicitar_correccion_guarda_campos_y_desbloquea_solo_ese_formulario(self):
        response = self._solicitar({'form2a': {'paso2': {'rut': 'DV no coincide'}}})
        self.assertEqual(response.status_code, 200)

        self.postulacion.refresh_from_db()
        self.form2a.refresh_from_db()
        self.form2b.refresh_from_db()
        self.assertEqual(self.postulacion.estado, estados.REQUIERE_SUBSANACION)
        observacion = self.postulacion.observaciones_campos['form2a']['paso2']['rut']
        self.assertEqual(observacion['motivo'], 'DV no coincide')
        self.assertEqual(observacion['valor_anterior']['rut'], '11.111.111-1')
        self.assertEqual(observacion['valor_anterior']['rut_dv'], '1')
        # Only the observed form is unlocked: it is no longer complete and becomes editable
        self.assertFalse(self.postulacion.form2a_completado)
        self.assertTrue(self.postulacion.form2b_completado)
        self.assertTrue(self.postulacion.formulario_editable('form2a'))
        self.assertFalse(self.postulacion.formulario_editable('form2b'))

    def test_no_se_desbloquea_un_formulario_sin_campos_marcados(self):
        self.client.force_authenticate(self.revisor)
        for datos in ({'unlock_form2a': True, 'comentarios': 'Revisar'},           # no field at all
                      {'unlock_form2b': True, 'comentarios': 'Revisar',            # F-2.B without fields
                       'observaciones': {'form2a': {'paso2': {'rut': ''}}}}):
            with self.subTest(datos=datos):
                response = self.client.post(self.url, datos, format='json')
                self.assertEqual(response.status_code, 400)
                self.assertIn('incorrecto', response.data['error'])
        self.postulacion.refresh_from_db()
        self.assertEqual(self.postulacion.estado, estados.EN_REVISION)
        self.assertTrue(self.postulacion.form2b_completado)

    def test_campo_inexistente_es_rechazado(self):
        response = self._solicitar({'form2a': {'paso2': {'no_existe': ''}}})
        self.assertEqual(response.status_code, 400)
        self.postulacion.refresh_from_db()
        self.assertEqual(self.postulacion.estado, estados.EN_REVISION)

    def test_postulante_solo_puede_modificar_campos_observados(self):
        import json
        self._solicitar({'form2a': {'paso2': {'rut': ''}}})

        self.client.force_authenticate(self.postulante)
        response = self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id,
            'estado': estados.BORRADOR,
            'paso2_data': json.dumps({
                'nombre': 'Nombre Cambiado', 'rut': '12.345.678-5', 'rut_body': '12.345.678', 'rut_dv': '5',
            }),
        })
        self.assertIn(response.status_code, (200, 201), response.content)

        self.form2a.refresh_from_db()
        self.assertEqual(self.form2a.paso2_data['rut'], '12.345.678-5')
        self.assertEqual(self.form2a.paso2_data['rut_dv'], '5')
        self.assertEqual(self.form2a.paso2_data['nombre'], 'Juan Pérez')  # not observed: kept

    def test_campo_editable_solo_los_campos_marcados(self):
        from subvencion.subsanacion import campo_editable
        self.assertTrue(campo_editable(self.postulacion, 'form2a')('paso1', 'institucion'))  # not in subsanación yet
        self.assertTrue(campo_editable(None, 'form2a')('paso1', 'institucion'))  # no postulación yet
        self._solicitar({'form2a': {'paso2': {'rut': 'DV no coincide'}}})
        self.postulacion.refresh_from_db()
        editable = campo_editable(self.postulacion, 'form2a')
        self.assertTrue(editable('paso2', 'rut'))
        self.assertTrue(editable('paso2', 'rut_dv'))  # companion key
        self.assertFalse(editable('paso2', 'correo'))
        self.assertFalse(editable('paso1', 'institucion'))

    def test_formulario_expone_campos_observados_al_postulante(self):
        self._solicitar({'form2a': {'paso2': {'rut': 'DV no coincide'}}})

        self.client.force_authenticate(self.postulante)
        response = self.client.get(f'/api/subvencion/form2a/{self.form2a.id}/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['campos_observados'], {'paso2': {'rut': {'motivo': 'DV no coincide', 'corregido': False}}})


class SubsanacionDeAmbosFormulariosTestCase(TestCase):
    """Corrections asked in F-2.A and F-2.B at once: each one can be corrected and sent in any order."""

    def test_ambos_formularios_se_corrigen_en_cualquier_orden(self):
        from rest_framework.test import APIClient
        from backend.maquina_estados import cambiar_estado
        inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                             is_inspector=True)
        for n, orden in enumerate((('form2a', 'form2b'), ('form2b', 'form2a'))):
            with self.subTest(orden=orden):
                vecino = User.objects.create_user(username=f'v{n}', email=f'v{n}@example.com', password='x', rut=f'9{n}')
                concurso = Concurso.objects.create(
                    nombre='C', descripcion='d', estado='activo', fecha_apertura=timezone.now(),
                    fecha_cierre=timezone.now() + timezone.timedelta(days=10),
                )
                completos = {
                    'form2a': {**FORM2A_COMPLETO, 'paso6_data': {
                        'no_residente': False, **{f'doc{i}': f'uploads/{i}.pdf' for i in range(1, 15)}}},
                    'form2b': FORM2B_COMPLETO,
                }
                p, _, _ = crear_postulacion(vecino, concurso, estado=estados.EN_REVISION, **completos)
                campos = {'form2a': ('paso1', 'institucion'), 'form2b': ('paso1', 'titulo')}
                cambiar_estado(
                    p, estados.REQUIERE_SUBSANACION, inspector, motivo='x', desbloquear=('form2a', 'form2b'),
                    observaciones={k: {paso: {campo: {
                        'motivo': 'm', 'valor_anterior': {campo: completos[k][f'{paso}_data'][campo]}}}}
                        for k, (paso, campo) in campos.items()},
                )
                client = APIClient()
                client.force_authenticate(vecino)
                for key in orden:
                    paso, campo = campos[key]
                    form = getattr(Postulacion.objects.get(pk=p.pk), key)
                    url = f'/api/subvencion/{key}/{form.id}/'
                    self.assertFalse(client.get(url).data['campos_observados'][paso][campo]['corregido'])
                    datos = {k: v for k, v in client.get(url).data.items() if k.endswith('_data')}
                    datos[f'{paso}_data'] = {**datos[f'{paso}_data'], campo: 'Valor corregido'}
                    # Saving the draft marks the field as corrected, but doesn't send the form
                    response = client.patch(url, {'estado': estados.BORRADOR, **datos}, format='json')
                    self.assertEqual(response.status_code, 200, response.content)
                    self.assertTrue(response.data['campos_observados'][paso][campo]['corregido'])
                    self.assertFalse(response.data['completado'])
                    response = client.patch(url, {'estado': estados.ENVIADA, **datos}, format='json')
                    self.assertEqual(response.status_code, 200, response.content)
                    self.assertTrue(response.data['completado'])
                response = client.post('/api/postulaciones/submit_postulacion/', {'concurso_id': concurso.id}, format='json')
                self.assertEqual(response.status_code, 200, response.content)
                p.refresh_from_db()
                self.assertEqual(p.estado, estados.ENVIADA)


class ReglasNuevasEnSubsanacionTestCase(TestCase):
    """
    A form sent before a rule existed (here, a "#" and a comma in the institution
    name) can still be corrected: the rule only looks at the fields the applicant
    can change, so a value kept locked never blocks resending.
    """

    def _postulacion_en_subsanacion(self, n, paso, campo):
        from backend.maquina_estados import cambiar_estado
        inspector = User.objects.create_user(username=f'insp{n}', email=f'i{n}@example.com', password='x', rut=f'3{n}',
                                             is_inspector=True)
        vecino = User.objects.create_user(username=f'v{n}', email=f'v{n}@example.com', password='x', rut=f'9{n}')
        concurso = Concurso.objects.create(
            nombre='C', descripcion='d', estado='activo', fecha_apertura=timezone.now(),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        antiguo = {
            **FORM2A_COMPLETO,
            'paso1_data': {**FORM2A_COMPLETO['paso1_data'], 'institucion': 'Club Deportivo, Social y Cultural #1'},
            'paso6_data': {'no_residente': False, **{f'doc{i}': f'uploads/{i}.pdf' for i in range(1, 15)}},
        }
        p, form2a, _ = crear_postulacion(vecino, concurso, estado=estados.EN_REVISION, form2a=antiguo, form2b=FORM2B_COMPLETO)
        cambiar_estado(p, estados.REQUIERE_SUBSANACION, inspector, motivo='x', desbloquear=('form2a',),
                       observaciones={'form2a': {paso: {campo: {
                           'motivo': 'm', 'valor_anterior': {campo: antiguo[f'{paso}_data'][campo]}}}}})
        from rest_framework.test import APIClient
        client = APIClient()
        client.force_authenticate(vecino)
        url = f'/api/subvencion/form2a/{form2a.id}/'
        datos = {k: v for k, v in client.get(url).data.items() if k.endswith('_data')}
        return client, url, datos

    def test_el_nombre_bloqueado_con_caracteres_antiguos_no_impide_reenviar(self):
        client, url, datos = self._postulacion_en_subsanacion(1, 'paso2', 'nombre')
        datos['paso2_data'] = {**datos['paso2_data'], 'nombre': 'Ana Corregida'}
        response = client.patch(url, {'estado': estados.ENVIADA, **datos}, format='json')
        self.assertEqual(response.status_code, 200, response.content)

    def test_si_el_revisor_marca_el_nombre_hay_que_corregirlo(self):
        client, url, datos = self._postulacion_en_subsanacion(2, 'paso1', 'institucion')
        response = client.patch(url, {'estado': estados.ENVIADA, **datos}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('nombre de la institución', str(response.data['detail']))
        datos['paso1_data'] = {**datos['paso1_data'], 'institucion': 'Club Deportivo Social y Cultural N° 1'}
        response = client.patch(url, {'estado': estados.ENVIADA, **datos}, format='json')
        self.assertEqual(response.status_code, 200, response.content)


class SeguridadPermisosTestCase(TestCase):
    """Production-readiness rules: who can delete, edit and upload what."""

    def setUp(self):
        from rest_framework.test import APIClient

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
        self.postulacion, self.form2a, _ = crear_postulacion(
            self.vecino, self.concurso, completados=False, form2a={'paso2_data': {'nombre': 'Juan'}}, form2b=False,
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
            response = self.client.post('/api/subvencion/form2a/', {'concurso': self.concurso.id, 'estado': estados.BORRADOR}, format='json')
            self.assertEqual(response.status_code, 403)
        self.form2a.refresh_from_db()
        self.assertEqual(self.form2a.paso2_data['nombre'], 'Juan')

    def test_postulante_ve_su_postulacion_aunque_el_concurso_se_cancele(self):
        for estado_concurso in ('cancelado', 'finalizado'):
            with self.subTest(estado_concurso=estado_concurso):
                Concurso.objects.filter(pk=self.concurso.pk).update(estado=estado_concurso)
                self.client.force_authenticate(self.vecino)
                self.assertEqual(self.client.get(f'/api/concursos/{self.concurso.id}/').status_code, 200)
                listado = self.client.get('/api/concursos/').data
                listado = listado.get('results', listado) if isinstance(listado, dict) else listado
                self.assertNotIn(self.concurso.id, [c['id'] for c in listado])  # not offered as open
                response = self.client.get(f'/api/subvencion/form2a/?concurso={self.concurso.id}')
                filas = response.data.get('results', response.data) if isinstance(response.data, dict) else response.data
                self.assertEqual([f['id'] for f in filas], [self.form2a.id])
                self.assertEqual(self.client.get(f'/api/postulaciones/{self.postulacion.id}/').status_code, 200)

                # Someone who never applied still can't see a closed concurso
                self.client.force_authenticate(self.otro)
                self.assertEqual(self.client.get(f'/api/concursos/{self.concurso.id}/').status_code, 404)

    def test_concurso_cerrado_no_se_edita(self):
        url = f'/api/concursos/{self.concurso.id}/'
        for estado_concurso in ('finalizado', 'cancelado'):
            Concurso.objects.filter(pk=self.concurso.pk).update(estado=estado_concurso)
            for user in (self.inspector, self.jefe):
                self.client.force_authenticate(user)
                with self.subTest(estado=estado_concurso, user=user.username):
                    self.assertEqual(self.client.patch(url, {'nombre': 'Otro'}, format='json').status_code, 409)
                    self.assertEqual(self.client.patch(url, {'estado': 'activo'}, format='json').status_code, 409)
                    completo = {'nombre': 'Otro', 'descripcion': 'x', 'estado': 'activo'}
                    self.assertEqual(self.client.put(url, completo, format='json').status_code, 409)
            self.concurso.refresh_from_db()
            self.assertEqual((self.concurso.nombre, self.concurso.estado), ('Concurso', estado_concurso))

    def test_concurso_con_postulaciones_no_vuelve_a_borrador(self):
        jefe = User.objects.create_user(username='jefe_b', email='jefe_b@example.com', password='x',
                                        rut='71', is_inspector=True, can_create_admins=True)
        self.client.force_authenticate(jefe)
        vacio = Concurso.objects.create(
            nombre='Vacio', descripcion='d', estado='activo', fecha_apertura=timezone.now(),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        self.assertTrue(self.concurso.postulaciones.exists())
        for concurso, codigo, estado in ((self.concurso, 409, 'activo'), (vacio, 200, 'borrador')):
            with self.subTest(concurso=concurso.nombre):
                response = self.client.patch(f'/api/concursos/{concurso.id}/', {'estado': 'borrador'}, format='json')
                self.assertEqual(response.status_code, codigo, response.content)
                concurso.refresh_from_db()
                self.assertEqual(concurso.estado, estado)

    def test_concurso_con_postulaciones_solo_cambia_estado_y_extiende_el_cierre(self):
        url = f'/api/concursos/{self.concurso.id}/'
        self.assertTrue(self.concurso.postulaciones.exists())
        cierre = self.concurso.fecha_cierre
        apertura_otra_hora = timezone.localtime(self.concurso.fecha_apertura).replace(hour=0, minute=0, second=0)
        actuales = {'nombre': self.concurso.nombre, 'descripcion': self.concurso.descripcion,
                    'tipo': self.concurso.tipo, 'fecha_apertura': apertura_otra_hora.isoformat()}
        for user in (self.inspector, self.jefe):
            self.client.force_authenticate(user)
            for cambio in ({'nombre': 'Otro'}, {'descripcion': 'Otra'}, {'fondo': 'Otro fondo'},
                           {'tipo': 'extraordinario'},
                           {'fecha_apertura': (self.concurso.fecha_apertura - timezone.timedelta(days=3)).isoformat()},
                           {'fecha_cierre': (cierre - timezone.timedelta(days=1)).isoformat()}):
                with self.subTest(user=user.username, cambio=cambio):
                    response = self.client.patch(url, cambio, format='json')
                    self.assertEqual(response.status_code, 409, response.content)
                    self.assertIn('ya tiene postulaciones', response.data['error'])
        self.concurso.refresh_from_db()
        self.assertEqual((self.concurso.nombre, self.concurso.fecha_cierre), ('Concurso', cierre))

        # What the edit form sends: the same texts and day, a later close and the state
        nuevo_cierre = cierre + timezone.timedelta(days=7)
        response = self.client.patch(url, {**actuales, 'fecha_cierre': nuevo_cierre.isoformat(), 'estado': 'activo'},
                                     format='json')
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(self.client.patch(url, {'estado': 'finalizado'}, format='json').status_code, 200)
        self.concurso.refresh_from_db()
        self.assertEqual((self.concurso.fecha_cierre, self.concurso.estado), (nuevo_cierre, 'finalizado'))

    def test_concurso_sin_postulaciones_se_edita_libremente(self):
        self.client.force_authenticate(self.inspector)
        vacio = Concurso.objects.create(nombre='Vacio', descripcion='d', estado='activo', fecha_apertura=timezone.now(),
                                        fecha_cierre=timezone.now() + timezone.timedelta(days=10))
        response = self.client.patch(f'/api/concursos/{vacio.id}/', {
            'nombre': 'Nuevo nombre', 'tipo': 'extraordinario',
            'fecha_cierre': (timezone.now() + timezone.timedelta(days=2)).isoformat()}, format='json')
        self.assertEqual(response.status_code, 200, response.content)
        vacio.refresh_from_db()
        self.assertEqual((vacio.nombre, vacio.tipo), ('Nuevo nombre', 'extraordinario'))

    def test_concurso_se_crea_en_borrador_se_publica_y_se_finaliza(self):
        self.client.force_authenticate(self.inspector)
        response = self.client.post('/api/concursos/', {
            'nombre': 'Nuevo', 'descripcion': 'd', 'estado': 'borrador',
            'fecha_apertura': timezone.now().isoformat(),
            'fecha_cierre': (timezone.now() + timezone.timedelta(days=5)).isoformat(),
        }, format='json')
        self.assertEqual(response.status_code, 201, response.content)
        url = f"/api/concursos/{response.data['id']}/"
        self.client.force_authenticate(self.vecino)
        self.assertEqual(self.client.get(url).status_code, 404)  # a draft isn't public
        self.client.force_authenticate(self.inspector)
        # The "Finalizar" button sends only the state: that needs PATCH, PUT rejects it
        self.assertEqual(self.client.put(url, {'estado': 'activo'}, format='json').status_code, 400)
        for nuevo in ('activo', 'finalizado'):
            response = self.client.patch(url, {'estado': nuevo}, format='json')
            self.assertEqual((response.status_code, response.data['estado']), (200, nuevo))

    def test_la_postulacion_indica_el_estado_del_concurso(self):
        Concurso.objects.filter(pk=self.concurso.pk).update(estado='cancelado')
        for user in (self.vecino, self.inspector):
            self.client.force_authenticate(user)
            response = self.client.get(f'/api/postulaciones/{self.postulacion.id}/')
            self.assertEqual(response.data['concurso_estado'], 'cancelado')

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
            excel = b'PK\x03\x04 contenido de un xlsx'
            for nombre in ('planilla.xlsx', 'planilla.xls', 'carta.docx', 'carta.doc', 'datos.zip'):
                with self.subTest(nombre=nombre):
                    self.assertEqual(self._upload('doc1', nombre, excel).status_code, 400)
            # Renaming it doesn't help: the content must match the extension
            for nombre in ('planilla.pdf', 'planilla.jpg', 'planilla.png'):
                with self.subTest(nombre=nombre):
                    response = self._upload('doc1', nombre, excel)
                    self.assertEqual(response.status_code, 400)
                    self.assertIn('no corresponde', response.data['detail'])
            self.assertEqual(self._upload('doc1', 'grande.pdf', b'0' * (10 * 1024 * 1024 + 1)).status_code, 400)
            guardar.assert_not_called()

            self.assertEqual(self._upload('doc1', 'ok.pdf').status_code, 200)
            guardar.assert_called_once()
            for nombre, contenido in (('A.PDF', b'%PDF-1.7'), ('a.jpg', b'\xff\xd8\xff\xe0'),
                                      ('a.jpeg', b'\xff\xd8\xff\xe1'), ('a.png', b'\x89PNG\r\n\x1a\n')):
                with self.subTest(nombre=nombre):
                    self.assertEqual(self._upload('doc1', nombre, contenido).status_code, 200)


class ReglasDeNegocioTestCase(TestCase):
    """Dates, folio, submission prerequisites, evaluation transitions and subsanación deadline."""

    def setUp(self):
        from rest_framework.test import APIClient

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
        # A borrador postulación (created when the concurso was picked) with both forms sent
        _, self.form2a, self.form2b = crear_postulacion(
            self.vecino, self.concurso, form2a={'paso4_data': PASO4_2A_OK}, form2b={'paso7_data': PASO7_2B_OK},
        )

    @property
    def postulacion(self):
        return Postulacion.objects.get(usuario=self.vecino, concurso=self.concurso)

    def _ajustar(self, **campos):
        Postulacion.objects.filter(usuario=self.vecino, concurso=self.concurso).update(**campos)
        return self.postulacion

    def _como_subsanacion(self, **campos):
        """Puts the borrador straight in requiere_subsanacion, with what the DB requires of a sent one."""
        hace = timezone.now() - timezone.timedelta(days=16)
        return self._ajustar(estado=estados.REQUIERE_SUBSANACION, fecha_envio=timezone.now(),
                             codigo_folio='PO9999001', fecha_subsanacion=hace, **campos)

    def _submit(self):
        self.client.force_authenticate(self.vecino)
        return self.client.post('/api/postulaciones/submit_postulacion/', {'concurso_id': self.concurso.id}, format='json')

    def _cerrar_concurso(self):
        self.concurso.fecha_cierre = timezone.now() - timezone.timedelta(minutes=1)
        self.concurso.save()

    def test_envio_asigna_folio(self):
        response = self._submit()
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(self.postulacion.estado, estados.ENVIADA)
        self.assertTrue(self.postulacion.codigo_folio.startswith('PO'))
        self.assertEqual(response.data['codigo_folio'], self.postulacion.codigo_folio)

    def test_envio_no_crea_la_postulacion(self):
        """The postulación is created when the concurso is picked, never by the submission."""
        from subvencion.models import Form2ASubmission, Form2BSubmission
        Form2ASubmission.objects.all().delete()
        Form2BSubmission.objects.all().delete()
        Postulacion.objects.all().delete()
        self.assertEqual(self._submit().status_code, 400)
        self.assertFalse(Postulacion.objects.exists())

    def test_borrador_no_tiene_folio_hasta_enviar(self):
        self.assertIsNone(self.postulacion.codigo_folio)
        self.assertEqual(self._submit().status_code, 200)
        self.assertTrue(self.postulacion.codigo_folio)

    def test_no_se_puede_postular_con_concurso_cerrado(self):
        self._cerrar_concurso()
        self.assertEqual(self._submit().status_code, 400)
        self.concurso.fecha_cierre = timezone.now() + timezone.timedelta(days=1)
        self.concurso.estado = 'finalizado'
        self.concurso.save()
        self.assertEqual(self._submit().status_code, 400)
        self.assertEqual(self.postulacion.estado, estados.BORRADOR)
        self.assertIsNone(self.postulacion.codigo_folio)

    def test_no_se_puede_postular_con_formulario_en_borrador(self):
        self._ajustar(form2b_completado=False)
        response = self._submit()
        self.assertEqual(response.status_code, 400)
        self.assertIn('F-2.B', response.data['error'])

    def test_formularios_no_se_guardan_con_concurso_cerrado(self):
        import json
        self._ajustar(form2a_completado=False)
        self._cerrar_concurso()
        self.client.force_authenticate(self.vecino)
        response = self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id, 'estado': estados.BORRADOR, 'paso1_data': json.dumps({'institucion': 'X'}),
        })
        self.assertEqual(response.status_code, 400)

    def test_subsanacion_permitida_despues_del_cierre_pero_no_vencida(self):
        self._submit()
        folio = self.postulacion.codigo_folio
        self._evaluar(estados.INICIAR_REVISION)
        self.client.force_authenticate(self.inspector)
        self.client.post(f'/api/postulaciones/{self.postulacion.id}/solicitar-correccion/',
                         {'observaciones': {'form2a': {'paso4': {'monto_total': ''}}}, 'comentarios': 'Corregir'},
                         format='json')
        self._cerrar_concurso()

        # The unlocked form must be re-sent before re-submitting
        self.assertFalse(self.postulacion.form2a_completado)
        response = self._submit()
        self.assertEqual(response.status_code, 400)
        self.assertIn('F-2.A', response.data['error'])

        self._ajustar(form2a_completado=True)
        self.assertEqual(self._submit().status_code, 200)
        self.assertEqual(self.postulacion.codigo_folio, folio)  # the folio doesn't change on re-submission

    def test_reabrir_un_formulario_completado_antes_de_enviar(self):
        url = f'/api/postulaciones/{self.postulacion.id}/reabrir-formulario/'
        self.client.force_authenticate(self.inspector)
        self.assertEqual(self.client.post(url, {'form': 'form2a'}, format='json').status_code, 403)
        self.client.force_authenticate(self.vecino)
        self.assertEqual(self.client.post(url, {'form': 'otro'}, format='json').status_code, 400)
        detalle = self.client.get(f'/api/postulaciones/{self.postulacion.id}/').data
        self.assertEqual(detalle['formularios_reabribles'], ['form2a', 'form2b'])

        response = self.client.post(url, {'form': 'form2b'}, format='json')
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual((self.postulacion.form2a_completado, self.postulacion.form2b_completado), (True, False))
        self.assertTrue(self.postulacion.formulario_editable('form2b'))
        # It is open again: reopening twice is an error, and it can't be sent until completed
        self.assertEqual(self.client.post(url, {'form': 'form2b'}, format='json').status_code, 409)
        self.assertEqual(self._submit().status_code, 400)
        self._ajustar(form2b_completado=True)
        self.assertEqual(self._submit().status_code, 200)
        # Once sent, nothing can be reopened
        self.client.force_authenticate(self.vecino)
        self.assertEqual(self.client.post(url, {'form': 'form2a'}, format='json').status_code, 409)
        self.assertEqual(self.client.get(f'/api/postulaciones/{self.postulacion.id}/').data['formularios_reabribles'], [])

    def test_reabrir_en_subsanacion_solo_el_formulario_desbloqueado_y_con_concurso_cerrado(self):
        url = f'/api/postulaciones/{self.postulacion.id}/reabrir-formulario/'
        self._submit()
        self._evaluar(estados.INICIAR_REVISION)
        self.client.force_authenticate(self.inspector)
        self.client.post(f'/api/postulaciones/{self.postulacion.id}/solicitar-correccion/',
                         {'observaciones': {'form2a': {'paso4': {'monto_total': ''}}}, 'comentarios': 'Corregir'},
                         format='json')
        self._ajustar(form2a_completado=True)  # the applicant already corrected and completed it
        self._cerrar_concurso()                # subsanación continues after the close
        self.client.force_authenticate(self.vecino)
        self.assertEqual(self.client.post(url, {'form': 'form2b'}, format='json').status_code, 409)
        self.assertEqual(self.client.post(url, {'form': 'form2a'}, format='json').status_code, 200)
        self.assertFalse(self.postulacion.form2a_completado)

    def test_borrador_no_se_reabre_con_el_concurso_cerrado(self):
        self._cerrar_concurso()
        self.client.force_authenticate(self.vecino)
        response = self.client.post(f'/api/postulaciones/{self.postulacion.id}/reabrir-formulario/', {'form': 'form2a'},
                                    format='json')
        self.assertEqual(response.status_code, 409)
        self.assertTrue(self.postulacion.form2a_completado)

    def test_subsanacion_vencida_no_se_puede_reenviar(self):
        self._como_subsanacion()
        response = self._submit()
        self.assertEqual(response.status_code, 400)
        self.assertIn('plazo', response.data['error'])

    def test_comando_vencimiento_declara_no_admisible_y_bloquea_formularios(self):
        from django.core.management import call_command
        from io import StringIO
        self._como_subsanacion(form2a_completado=False)
        self.assertTrue(self.postulacion.formulario_editable('form2a'))
        call_command('expire_subsanaciones', stdout=StringIO())
        self.assertEqual(self.postulacion.estado, estados.NO_ADMISIBLE)
        self.assertFalse(self.postulacion.formulario_editable('form2a'))

    def _evaluar(self, accion, comentarios=''):
        self.client.force_authenticate(self.inspector)
        return self.client.post(f'/api/postulaciones/{self.postulacion.id}/evaluate/',
                                {'accion': accion, 'comentarios': comentarios}, format='json')

    def test_evaluacion_respeta_estados_y_registra_revisor(self):
        # A borrador can't be declared admisible (invalid transition -> 409)
        borrador = self.postulacion
        self.assertEqual(self._evaluar(estados.DECLARAR_ADMISIBLE).status_code, 409)

        self._submit()
        self.assertEqual(self.postulacion.id, borrador.id)
        # From enviada the only step is starting the review
        self.assertEqual(self._evaluar(estados.DECLARAR_ADMISIBLE).status_code, 409)
        self.assertEqual(self._evaluar(estados.INICIAR_REVISION).status_code, 200)
        self.assertEqual(self._evaluar(estados.DECLARAR_NO_ADMISIBLE).status_code, 400)  # reason required
        self.assertEqual(self._evaluar(estados.DECLARAR_ADMISIBLE).status_code, 200)
        self.assertEqual(self.postulacion.estado, estados.ADMISIBLE)
        self.assertEqual(self.postulacion.evaluado_por, self.inspector)
        self.assertIsNotNone(self.postulacion.fecha_evaluacion)

        # A decided postulación can't be reopened or changed
        self.assertEqual(self._evaluar(estados.INICIAR_REVISION).status_code, 409)
        self.assertEqual(self._evaluar(estados.DECLARAR_NO_ADMISIBLE, 'x').status_code, 409)


    def test_no_admisible_no_queda_en_subsanacion(self):
        """Declaring no admisible must end in no_admisible with the forms locked, never in subsanación."""
        self._submit()
        self._evaluar(estados.INICIAR_REVISION)
        response = self._evaluar(estados.DECLARAR_NO_ADMISIBLE, 'No cumple las bases')
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(self.postulacion.estado, estados.NO_ADMISIBLE)
        for form_key in Postulacion.FORM_KEYS:
            self.assertFalse(self.postulacion.formulario_editable(form_key))

    def test_revision_bloqueada_para_otros_revisores(self):
        """Only the reviewer who started the review (or the Inspector Jefe) can decide on it."""
        self._submit()
        self.assertEqual(self._evaluar(estados.INICIAR_REVISION).status_code, 200)
        otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='4',
                                        is_inspector=True, primer_nombre='Otra', primer_apellido='Revisora')
        jefe = User.objects.create_user(username='jefe', email='j@example.com', password='x', rut='5',
                                        is_inspector=True, can_create_admins=True)
        url = f'/api/postulaciones/{self.postulacion.id}'

        # The list and the detail say who is reviewing it
        self.client.force_authenticate(otro)
        datos = self.client.get(f'{url}/').data
        self.assertEqual(datos['revisor_en_curso_id'], self.inspector.id)
        fila = self.client.get('/api/postulaciones/').data['results'][0]
        self.assertEqual(fila['revisor_en_curso_id'], self.inspector.id)

        # Another reviewer can't decide or ask for corrections
        r = self.client.post(f'{url}/evaluate/', {'accion': estados.DECLARAR_ADMISIBLE}, format='json')
        self.assertEqual(r.status_code, 403)
        self.assertIn('está revisando', r.data['error'])
        r = self.client.post(f'{url}/solicitar-correccion/', {
            'observaciones': {'form2a': {'paso4': {'monto_total': ''}}}, 'comentarios': 'x'}, format='json')
        self.assertEqual(r.status_code, 403)
        self.assertEqual(self.postulacion.estado, estados.EN_REVISION)

        # The Inspector Jefe is never blocked
        self.client.force_authenticate(jefe)
        r = self.client.post(f'{url}/evaluate/', {'accion': estados.DECLARAR_ADMISIBLE}, format='json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIsNone(self.client.get(f'{url}/').data['revisor_en_curso_id'])

    def test_revisor_que_inicio_puede_decidir(self):
        self._submit()
        self._evaluar(estados.INICIAR_REVISION)
        self.assertEqual(self._evaluar(estados.DECLARAR_ADMISIBLE).status_code, 200)

    def test_formularios_y_cronometro_desde_iniciar_revision(self):
        """A reviewer opens the forms only after "Iniciar revisión"; the clock counts from there."""
        self._submit()
        url_form = f'/api/subvencion/form2a/{self.form2a.id}/'
        self.client.force_authenticate(self.inspector)
        r = self.client.get(url_form)
        self.assertEqual(r.status_code, 403)
        self.assertIn('Inicia la revisión', str(r.data))
        datos = self.client.get(f'/api/postulaciones/{self.postulacion.id}/').data
        self.assertIsNone(datos['revision_iniciada_en'])
        self.assertIsNone(datos['revision_segundos'])

        # The Inspector Jefe can look without starting it
        jefe = User.objects.create_user(username='jefe2', email='j2@example.com', password='x', rut='6',
                                        is_inspector=True, can_create_admins=True)
        self.client.force_authenticate(jefe)
        self.assertEqual(self.client.get(url_form).status_code, 200)

        self.client.force_authenticate(self.inspector)
        self.assertEqual(self._evaluar(estados.INICIAR_REVISION).status_code, 200)
        self.assertEqual(self.client.get(url_form).status_code, 200)
        HistorialEstado.objects.filter(postulacion=self.postulacion, estado_nuevo=estados.EN_REVISION).update(
            fecha=timezone.now() - timezone.timedelta(minutes=5))
        datos = self.client.get(f'/api/postulaciones/{self.postulacion.id}/').data
        self.assertIsNotNone(datos['revision_iniciada_en'])
        self.assertGreaterEqual(datos['revision_segundos'], 300)
        fila = self.client.get('/api/postulaciones/').data['results'][0]
        self.assertGreaterEqual(fila['revision_segundos'], 300)

    def test_no_se_puede_postular_si_montos_no_coinciden(self):
        self.form2b.paso7_data = {**PASO7_2B_OK, 'presupuesto': [{'categoria': 'Materiales', 'items': [
            {'detalle': 'Resmas', 'cantidad': '10', 'precioUnitario': '4000', 'valorTotal': '40000'}]}]}
        self.form2b.save()
        response = self._submit()
        self.assertEqual(response.status_code, 400)
        self.assertIn('debe coincidir', response.data['error'])

    def _enviar_form2b(self, paso7):
        import json
        from subvencion.models import Form2BSubmission
        Form2BSubmission.objects.filter(postulacion__usuario=self.vecino).delete()
        self._ajustar(form2b_completado=False)
        pasos = {**PASOS_2B_OK, 'paso7_data': paso7}
        self.client.force_authenticate(self.vecino)
        return self.client.post('/api/subvencion/form2b/', {
            'concurso': self.concurso.id, 'estado': estados.ENVIADA, **{k: json.dumps(v) for k, v in pasos.items()},
        })

    def test_form2b_exige_montos_iguales_y_respuesta_de_honorarios(self):
        distinto = {**PASO7_2B_OK, 'presupuesto': [{'categoria': 'Materiales', 'items': [
            {'detalle': 'Resmas', 'cantidad': '1', 'precioUnitario': '1000'}]}]}
        response = self._enviar_form2b(distinto)
        self.assertEqual(response.status_code, 400)
        self.assertIn('debe coincidir', str(response.data))

        sin_respuesta = {k: v for k, v in PASO7_2B_OK.items() if k != 'incluyeServiciosHonorarios'}
        response = self._enviar_form2b(sin_respuesta)
        self.assertEqual(response.status_code, 400)
        self.assertIn('honorarios', str(response.data))

        con_honorarios_sin_respaldo = {**PASO7_2B_OK, 'incluyeServiciosHonorarios': True}
        response = self._enviar_form2b(con_honorarios_sin_respaldo)
        self.assertEqual(response.status_code, 400)
        self.assertIn('descripción', str(response.data))

        self.assertEqual(self._enviar_form2b(PASO7_2B_OK).status_code, 201)

    def test_form2a_no_puede_cambiar_monto_si_form2b_ya_fue_enviado(self):
        from subvencion import reglas
        self.assertIsNotNone(reglas.error_coincidencia_montos({'monto_total': '60.000'}, PASO7_2B_OK))
        self.assertIsNone(reglas.error_coincidencia_montos(PASO4_2A_OK, PASO7_2B_OK))

    def test_montos_en_formato_chileno(self):
        """'.' is always a thousands separator: 10 x '5.000' = $50.000."""
        from subvencion import reglas
        paso7 = {'presupuesto': [{'items': [{'cantidad': '10', 'precioUnitario': '5.000'}]}]}
        self.assertEqual(reglas.total_presupuesto(paso7), 50000)
        self.assertIsNone(reglas.error_coincidencia_montos({'monto_total': '50.000'}, paso7))


@AJUSTES_CORREO
class NotificacionesYExportacionTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient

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
        crear_postulacion(
            self.vecino, self.concurso,
            form2a={'paso1_data': {'correo': 'institucion@example.com'}, 'paso4_data': PASO4_2A_OK},
            form2b={'paso7_data': PASO7_2B_OK},
        )

    def test_correos_de_comprobante_y_resultado(self):
        from django.core import mail
        self.client.force_authenticate(self.vecino)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post('/api/postulaciones/submit_postulacion/', {'concurso_id': self.concurso.id}, format='json')
        postulacion = Postulacion.objects.get(usuario=self.vecino)
        # One message per recipient: the registered account first, then the institution
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn(postulacion.codigo_folio, mail.outbox[0].subject)
        self.assertEqual([m.to for m in mail.outbox], [['vecino@example.com'], ['institucion@example.com']])

        self.client.force_authenticate(self.inspector)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(f'/api/postulaciones/{postulacion.id}/evaluate/',
                             {'accion': estados.INICIAR_REVISION}, format='json')
            self.client.post(f'/api/postulaciones/{postulacion.id}/evaluate/',
                             {'accion': estados.DECLARAR_NO_ADMISIBLE, 'comentarios': 'Falta documentación'}, format='json')
        self.assertEqual(len(mail.outbox), 4)
        self.assertIn('no admisible', mail.outbox[2].subject)
        self.assertIn('Falta documentación', mail.outbox[2].body)

    def test_correo_admisible_no_dice_que_la_subvencion_fue_aprobada(self):
        from django.core import mail
        self.client.force_authenticate(self.vecino)
        self.client.post('/api/postulaciones/submit_postulacion/', {'concurso_id': self.concurso.id}, format='json')
        postulacion = Postulacion.objects.get(usuario=self.vecino)
        self.client.force_authenticate(self.inspector)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(f'/api/postulaciones/{postulacion.id}/evaluate/',
                             {'accion': estados.INICIAR_REVISION}, format='json')
            self.client.post(f'/api/postulaciones/{postulacion.id}/evaluate/',
                             {'accion': estados.DECLARAR_ADMISIBLE}, format='json')
        correo = mail.outbox[-1]
        self.assertIn('admisible', correo.subject)
        self.assertNotIn('aprobada', correo.subject.lower())
        self.assertIn('no significa que la subvención haya sido aprobada', correo.body)

    def test_exportacion_neutraliza_formulas(self):
        from backend.analytics import _celda
        self.assertEqual(_celda('=HYPERLINK("http://x")'), "'" + '=HYPERLINK("http://x")')
        self.assertEqual(_celda('@SUM(A1)'), "'@SUM(A1)")
        self.assertEqual(_celda('Juan Pérez'), 'Juan Pérez')
        self.assertEqual(_celda(42), 42)


@AJUSTES_CORREO
class CorreosAlPostulanteTestCase(TestCase):
    """Pieces of the email outbox (backend/notificaciones.py, backend/correo.py); the full cases are CP-27 to CP-31."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                                  is_inspector=True)
        now = timezone.now()
        self.concurso = Concurso.objects.create(
            nombre='Concurso', descripcion='Test', estado='activo',
            fecha_apertura=now - timezone.timedelta(days=1), fecha_cierre=now + timezone.timedelta(days=10),
        )

    def test_cada_campo_de_los_esquemas_tiene_su_nombre_para_los_correos(self):
        from subvencion import esquemas, etiquetas
        faltan = [
            f'{form_key}.{paso}.{campo}'
            for form_key, pasos in esquemas.PASOS.items() for paso in pasos
            for campo in esquemas.cargar(form_key, esquemas.SCHEMA_VERSION_ACTUAL, paso).get('properties', {})
            if campo not in etiquetas.OCULTOS and campo not in etiquetas.ETIQUETAS[form_key][paso]
        ]
        self.assertEqual(faltan, [], 'agregar la etiqueta en subvencion/etiquetas.py y en camposFormularios.js')
        self.assertEqual(etiquetas.etiqueta_campo('form2a', 'paso6', 'doc13'), '10. Antecedentes varios')
        self.assertEqual(etiquetas.etiqueta_campo('form2b', 'paso7', 'servicios_file_0'), 'Archivo de servicios 1')
        self.assertEqual(etiquetas.etiqueta_campo('form2b', 'paso3', 'campoNuevo_extra'), 'Campo nuevo extra')
        self.assertEqual(etiquetas.titulo_paso('form2a', 'paso9'), 'Paso 9')

    def test_la_espera_entre_intentos_crece_hasta_un_dia(self):
        from backend.correo import espera
        minutos = timezone.timedelta(minutes=1)
        self.assertEqual([espera(n) for n in (1, 2, 3, 4)], [minutos * m for m in (1, 3, 9, 27)])
        self.assertEqual(espera(8), timezone.timedelta(hours=24))
        self.assertEqual(espera(10), timezone.timedelta(hours=24))

    def test_errores_permanentes_y_temporales(self):
        import smtplib
        import socket
        from backend.correo import DireccionInvalida, es_permanente, falla_del_servidor

        def rechazo(codigo, texto):
            return smtplib.SMTPRecipientsRefused({'a@b.cl': (codigo, texto)})

        self.assertTrue(es_permanente(rechazo(550, b'No such user')))  # 5xx without an enhanced code
        self.assertTrue(es_permanente(rechazo(550, b'5.1.1 The email account that you tried to reach does not exist')))
        self.assertTrue(es_permanente(rechazo(550, '5.2.1 Mailbox disabled')))  # also as text
        self.assertFalse(es_permanente(rechazo(450, b'Mailbox busy')))
        self.assertFalse(es_permanente(rechazo(552, b'5.2.2 The email account is over quota')))  # it may empty
        self.assertFalse(es_permanente(rechazo(550, b'5.7.1 Relaying denied')))  # a configuration problem
        self.assertTrue(es_permanente(smtplib.SMTPDataError(554, b'Rejected')))
        self.assertFalse(es_permanente(smtplib.SMTPDataError(451, b'Try later')))
        self.assertTrue(es_permanente(DireccionInvalida('x')))
        # Server down, timeouts and configuration problems are retried
        for temporal in (ConnectionRefusedError(), socket.timeout(), smtplib.SMTPServerDisconnected(),
                         smtplib.SMTPAuthenticationError(535, b'Bad credentials'),
                         smtplib.SMTPSenderRefused(553, b'Not allowed', 'no-reply@x.cl')):
            self.assertFalse(es_permanente(temporal), temporal)
            self.assertTrue(falla_del_servidor(temporal), temporal)  # the rest of the batch waits
        # Gmail's daily quota: retried (it resets within a day), and the rest of the batch waits
        cuota = smtplib.SMTPDataError(550, b'5.4.5 Daily user sending quota exceeded.')
        self.assertFalse(es_permanente(cuota))
        self.assertTrue(falla_del_servidor(cuota))
        self.assertTrue(falla_del_servidor(smtplib.SMTPDataError(554, b'5.7.1 Message rejected by policy')))
        # About one recipient only: the rest of the batch goes on
        for propio in (rechazo(550, b'5.1.1 No such user'), rechazo(452, b'4.2.2 Mailbox full'),
                       smtplib.SMTPDataError(550, b'5.1.1 No such user'), DireccionInvalida('x')):
            self.assertFalse(falla_del_servidor(propio), propio)

    def test_message_id_estable_por_correo(self):
        from backend import correo
        from backend.models import NotificacionCorreo
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.ENVIADA)
        from unittest import mock
        fila = NotificacionCorreo.objects.create(postulacion=p, tipo='comprobante_envio', destinatario='v@example.com',
                                                 asunto='a', cuerpo='c')
        otra = NotificacionCorreo.objects.create(postulacion=p, tipo='comprobante_envio', destinatario='i@example.com',
                                                 asunto='a', cuerpo='c')
        with self.settings(DEFAULT_FROM_EMAIL='Subvenciones <no-reply@muni.cl>'):
            primero = correo.message_id(fila)
            self.assertTrue(primero.endswith('@muni.cl>'))
            # The same row read again a day later (a retry, another process): the same id
            un_dia_despues = timezone.now() + timezone.timedelta(days=1)
            with mock.patch('django.utils.timezone.now', return_value=un_dia_despues):
                self.assertEqual(correo.message_id(NotificacionCorreo.objects.get(pk=fila.pk)), primero)
            self.assertNotEqual(correo.message_id(otra), primero)  # and each row its own

    def test_un_correo_de_institucion_invalido_se_rechaza_al_enviar_el_formulario(self):
        from subvencion import reglas
        from backend import notificaciones
        self.assertFalse(reglas.correo_valido('a,b@c.cl'))  # the old pattern let it through
        self.assertTrue(reglas.correo_valido('junta.vecinos@municipalidad.cl'))
        errores = reglas.errores_form2a({'paso1_data': {'correo': 'a,b@c.cl', 'correo_confirmacion': 'a,b@c.cl'}})
        self.assertIn('Paso 1: el correo electrónico no es válido.', errores)
        # One saved before this rule only gets no copy: the account email still gets everything
        p, _, _ = crear_postulacion(self.vecino, self.concurso, form2a={'paso1_data': {'correo': 'a,b@c.cl'}})
        with self.assertLogs('backend.notificaciones', 'WARNING'):
            self.assertEqual(notificaciones.destinatarios(p), [('v@example.com', True)])

    def test_datos_mal_formados_no_rompen_el_correo(self):
        from backend.maquina_estados import cambiar_estado
        from backend.models import NotificacionCorreo
        # JSON the Django admin lets through: a list instead of an object, a reason that isn't an object
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.EN_REVISION,
                                    form2a={'paso1_data': ['no es un objeto']})
        cambiar_estado(p, estados.REQUIERE_SUBSANACION, self.inspector, motivo='Corregir',
                       observaciones={'form2a': {'paso1': {'rut': 'texto suelto'}}})
        fila = NotificacionCorreo.objects.get(postulacion=p)
        self.assertEqual((fila.destinatario, fila.estado_envio), ('v@example.com', 'pendiente'))
        self.assertIn('RUT de la institución: texto suelto', fila.cuerpo)

    def test_tareas_programadas_sigue_aunque_una_tarea_falle(self):
        from io import StringIO
        from unittest import mock
        from django.core.management import call_command
        from backend.management.commands import expire_subsanaciones
        from backend.management.commands.tareas_programadas import Command as TareasProgramadas
        with mock.patch.object(expire_subsanaciones.Command, 'handle', side_effect=RuntimeError('BD reiniciándose')), \
                mock.patch('backend.correo.entregar', return_value={'enviados': 1}) as entregar, \
                self.assertLogs('backend.management.commands.tareas_programadas', 'ERROR'):
            call_command('tareas_programadas', '--una-vez', stdout=StringIO())
            # The loop runs the hourly job again on the next round only when it failed
            self.assertFalse(TareasProgramadas(stdout=StringIO())._vencimientos())
        entregar.assert_called_once()  # the emails still went out after the other job failed
        self.assertTrue(TareasProgramadas(stdout=StringIO())._vencimientos())

    def test_enviar_correos_lista_los_fallidos_y_valida_los_ids(self):
        from io import StringIO
        from django.core.management import call_command
        from django.core.management.base import CommandError
        from backend.models import NotificacionCorreo
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.ENVIADA)
        fila = NotificacionCorreo.objects.create(
            postulacion=p, tipo='comprobante_envio', destinatario='v@example.com', asunto='a', cuerpo='c',
            estado_envio=NotificacionCorreo.FALLIDO, intentos=10, ultimo_error='SMTPAuthenticationError: 535')
        salida = StringIO()
        call_command('enviar_correos', '--listar', stdout=salida)
        self.assertIn(f'#{fila.pk}', salida.getvalue())
        self.assertIn('Fallido', salida.getvalue())
        self.assertIn('SMTPAuthenticationError: 535', salida.getvalue())
        with self.assertRaisesMessage(CommandError, 'No existen los correos: 999999'):
            call_command('enviar_correos', '--reintentar', '999999', stdout=StringIO())

    def test_el_vencimiento_sigue_si_una_postulacion_falla(self):
        from io import StringIO
        from unittest import mock
        from django.core.management import call_command
        from django.db import DatabaseError
        from backend.management.commands import expire_subsanaciones as comando
        # The demo data asks for corrections one day after the envío: 16 days ago
        envio = timezone.now() - timezone.timedelta(days=17)
        primera, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.REQUIERE_SUBSANACION,
                                          fecha_envio=envio)
        otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='2')
        segunda, _, _ = crear_postulacion(otro, self.concurso, estado=estados.REQUIERE_SUBSANACION,
                                          fecha_envio=envio)
        real = comando.cambiar_estado

        def falla_la_primera(postulacion, *args, **kwargs):
            if postulacion.pk == primera.pk:
                raise DatabaseError('fila bloqueada')
            return real(postulacion, *args, **kwargs)

        salida = StringIO()
        with mock.patch.object(comando, 'cambiar_estado', falla_la_primera), \
                self.assertLogs('backend.management.commands.expire_subsanaciones', 'ERROR'):
            call_command('expire_subsanaciones', stdout=salida)
        self.assertIn('1 postulación declarada no admisible', salida.getvalue())
        self.assertIn('1 con error', salida.getvalue())
        primera.refresh_from_db()
        segunda.refresh_from_db()
        self.assertEqual((primera.estado, segunda.estado), (estados.REQUIERE_SUBSANACION, estados.NO_ADMISIBLE))

    def test_la_api_dice_si_el_correo_del_estado_actual_salio(self):
        from rest_framework.test import APIClient
        from backend import correo
        from backend.maquina_estados import cambiar_estado
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.EN_REVISION)
        client = APIClient()
        client.force_authenticate(self.inspector)
        url = f'/api/postulaciones/{p.id}/'
        self.assertIsNone(client.get(url).data['correo_postulante'])  # 'en revisión' sends no email
        cambiar_estado(p, estados.ADMISIBLE, self.inspector)  # queued (the test transaction never commits)
        self.assertEqual(client.get(url).data['correo_postulante']['estado_envio'], 'pendiente')
        listado = client.get('/api/postulaciones/').data['results']
        self.assertEqual(listado[0]['correo_postulante']['estado_envio'], 'pendiente')
        correo.entregar()
        datos = client.get(url).data['correo_postulante']
        self.assertEqual(datos['estado_envio'], 'enviado')
        self.assertIsNotNone(datos['enviado_en'])


def _directiva(telefono='11111111'):
    return [{'cargo': cargo, 'nombre': nombre, 'cedula': cedula, 'telefono': telefono} for cargo, nombre, cedula in (
        ('Presidente', 'Ana', '11.111.111-1'), ('Tesorero', 'Beto', '12.345.678-5'),
        ('Secretario', 'Caro', '9.876.543-3'))]


def _proyecto_anterior(anio=None, **cambios):
    """A whole row of F-2.A paso 5 (an earlier project), of this year unless `anio` says otherwise."""
    from django.utils import timezone
    anio = anio or timezone.localdate().year
    return {'year': str(anio), 'project': 'Taller de verano', 'financing': 'Subvención I.M.A.', 'amount': '500000',
            'delivery_date': f'{anio}-01-15', 'submission_date': f'{anio}-03-20', 'website': '', **cambios}


class ReglasForm2ATestCase(TestCase):
    def _datos(self, **cambios):
        from django.utils import timezone
        datos = {
            'paso1_data': {'rut': '76.354.771-K', 'correo': 'a@b.cl', 'correo_confirmacion': 'a@b.cl',
                           'certificado_fecha': timezone.localdate().isoformat(), 'directiva': _directiva()},
            'paso2_data': {'rut': '12.345.678-5', 'correo': 'r@b.cl', 'correo_confirmacion': 'r@b.cl',
                           'comuna': 'Arica', 'documento_representacion': 'uploads/x.pdf'},
            'paso4_data': {'monto_total': '1.000.000', 'programa_caja': {'enero': '600.000', 'febrero': '400.000'}},
            'paso5_data': {'haParticipado': True, 'historial_proyectos': [_proyecto_anterior()]},
            # Every document the rules ask for (doc5 because paso 5 says it took part before)
            'paso6_data': {f'doc{n}': 'uploads/x.pdf' for n in (1, 2, 3, 4, 5, 7, 8, 14)},
        }
        for paso, valores in cambios.items():
            datos[paso] = {**datos.get(paso, {}), **valores}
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
            ({'paso6_data': {'doc7': ''}}, 'doc7'),
            ({'paso1_data': {'telefono': '+5 1234'}}, 'teléfono de la institución'),
            ({'paso1_data': {'directiva': [{'telefono': '12345'}]}}, 'teléfono de la directiva'),
            ({'paso2_data': {'telefono': '+56 58 220 1234'}}, 'teléfono del representante'),  # landlines: no
        ]
        for cambios, esperado in casos:
            errores = ' '.join(errores_form2a(self._datos(**cambios)))
            self.assertIn(esperado, errores, cambios)

    def test_telefonos_celulares_de_8_digitos(self):
        from subvencion.reglas import celular, telefono_valido, errores_form2a, normalizar_telefonos_form2a
        for valor in ('12345678', '912345678', '56912345678', '+56912345678', '+56 9 1234 5678', '1234 5678'):
            self.assertEqual(celular(valor), '12345678', valor)
        for malo in ('', '1234', '+56 9 1234 567', '+56 58 220 1234', '+56 2 2345 6789', '+1 555 123 4567'):
            self.assertFalse(telefono_valido(malo), malo)
        datos = normalizar_telefonos_form2a(self._datos(
            paso1_data={'telefono': '12345678', 'directiva': _directiva('+56 9 8765 4321')},
            paso2_data={'telefono': '987654321'}))
        self.assertEqual(datos['paso1_data']['telefono'], '12345678')
        self.assertEqual({m['telefono'] for m in datos['paso1_data']['directiva']}, {'87654321'})
        self.assertEqual(datos['paso2_data']['telefono'], '87654321')
        self.assertEqual(errores_form2a(datos), [])

    def test_solo_bancos_fiscalizados_por_la_cmf(self):
        from subvencion.esquemas import errores_paso
        from subvencion.reglas import BANCOS_CMF, errores_form2a
        self.assertEqual(len(BANCOS_CMF), 18)
        for banco in ('BE', 'BICE', 'TP', 'JPM'):
            self.assertEqual(errores_form2a(self._datos(paso1_data={'banco': banco})), [], banco)
            self.assertFalse(errores_paso('form2a', 'paso1', {'banco': banco}), banco)
        # The old options (Banco Security, now merged into BICE; Coopeuch; "Otro") still load
        # in a saved draft, but the form can't be sent with them
        for antiguo in ('SE', 'CP', 'OT'):
            self.assertFalse(errores_paso('form2a', 'paso1', {'banco': antiguo}), antiguo)
            self.assertIn('bancos fiscalizados por la CMF',
                          ' '.join(errores_form2a(self._datos(paso1_data={'banco': antiguo}))), antiguo)

    def test_entidad_que_otorga_la_personalidad_juridica(self):
        from subvencion.esquemas import errores_paso
        from subvencion.reglas import ENTIDADES_DECRETO, errores_form2a
        self.assertEqual(len(ENTIDADES_DECRETO), 7)
        for entidad in ('Municipalidad', 'Registro Civil', 'IND', 'Conadi', 'Ministerio de Justicia',
                        'Ministerio de Economía', 'Dirección del Trabajo'):
            self.assertEqual(errores_form2a(self._datos(paso1_data={'entidad_decreto': entidad})), [], entidad)
            self.assertFalse(errores_paso('form2a', 'paso1', {'entidad_decreto': entidad}), entidad)
        # "Otro" (with its free text) still loads in a saved draft, but the form can't be sent with it
        antiguo = {'entidad_decreto': 'Otro', 'entidad_decreto_otro': 'Una entidad'}
        self.assertFalse(errores_paso('form2a', 'paso1', antiguo))
        self.assertIn('entidad que otorgó la personalidad jurídica',
                      ' '.join(errores_form2a(self._datos(paso1_data=antiguo))))

    def test_directiva_con_presidente_tesorero_y_secretario(self):
        from subvencion.reglas import errores_form2a
        solo_presidente = self._datos(paso1_data={'directiva': _directiva()[:1]})
        self.assertIn('falta: Tesorero, Secretario', ' '.join(errores_form2a(solo_presidente)))
        sin_nombre = _directiva()
        sin_nombre[1]['nombre'] = ' '
        self.assertIn('falta: Tesorero', ' '.join(errores_form2a(self._datos(paso1_data={'directiva': sin_nombre}))))
        # More members besides the three are fine
        con_vocal = _directiva() + [{'cargo': 'Vocal', 'nombre': 'Dani', 'cedula': '8.765.432-K'}]
        self.assertEqual(errores_form2a(self._datos(paso1_data={'directiva': con_vocal})), [])

    def test_cedulas_de_la_directiva_con_su_digito_verificador(self):
        from subvencion.reglas import errores_form2a
        directiva = _directiva()
        directiva[1]['cedula'] = '12.345.678-4'  # the right digit is 5
        errores = ' '.join(errores_form2a(self._datos(paso1_data={'directiva': directiva})))
        self.assertIn('cédula de la directiva no es válida', errores)
        self.assertIn('(Tesorero)', errores)

    def test_caracteres_del_nombre_de_la_institucion_y_del_emisor_del_certificado(self):
        from subvencion.reglas import errores_form2a
        for nombre in ('Club Deportivo Los Andes', 'Junta de Vecinos N° 12', "Agrupación O'Higgins Nº 3"):
            self.assertEqual(errores_form2a(self._datos(paso1_data={'institucion': nombre})), [], nombre)
        for nombre in ('Club #1', 'Club Deportivo, Social y Cultural', '12', 'Club @Arica'):
            errores = ' '.join(errores_form2a(self._datos(paso1_data={'institucion': nombre})))
            self.assertIn('nombre de la institución solo puede tener letras', errores, nombre)
        for emisor in ('Registro Civil', 'Registro Civil e Identificación', 'Municipalidad de Arica'):
            self.assertEqual(errores_form2a(self._datos(paso1_data={'certificado_institucion': emisor})), [], emisor)
        for emisor in ('Registro Civil 2', 'Municipalidad (Arica)'):
            errores = ' '.join(errores_form2a(self._datos(paso1_data={'certificado_institucion': emisor})))
            self.assertIn('emitió el certificado de vigencia solo puede tener letras', errores, emisor)

    def test_correo_del_representante_legal(self):
        from subvencion.reglas import errores_form2a
        for correo in ('a,b@c.cl', 'sin-arroba.cl', 'a@b.c1', 'ñandu@correo.cl'):
            datos = self._datos(paso2_data={'correo': correo, 'correo_confirmacion': correo})
            self.assertIn('correo electrónico del representante legal', ' '.join(errores_form2a(datos)), correo)

    def test_las_reglas_nuevas_saltan_los_campos_que_no_se_pueden_cambiar(self):
        from subvencion.reglas import errores_form2a
        datos = self._datos(
            paso1_data={'institucion': 'Club #1', 'certificado_institucion': 'Registro Civil 2',
                        'directiva': [{**m, 'cedula': '12.345.678-4'} for m in _directiva()]},
            paso2_data={'correo': 'a,b@c.cl', 'correo_confirmacion': 'a,b@c.cl'})
        self.assertEqual(len(errores_form2a(datos)), 4)
        # In a subsanación where only the phones were flagged, none of them can be fixed
        self.assertEqual(errores_form2a(datos, editable=lambda paso, campo: campo == 'telefono'), [])
        solo_institucion = errores_form2a(datos, editable=lambda paso, campo: (paso, campo) == ('paso1', 'institucion'))
        self.assertEqual(len(solo_institucion), 1)
        self.assertIn('nombre de la institución', solo_institucion[0])

    def test_documento_subido_en_la_misma_peticion_cuenta(self):
        from subvencion.reglas import errores_form2a
        self.assertEqual(errores_form2a(self._datos(paso6_data={'doc1': ''}), archivos_nuevos={'doc1'}), [])

    def test_documentos_del_paso_6(self):
        from subvencion.reglas import errores_form2a

        def errores(**cambios):
            return ' '.join(errores_form2a(self._datos(**cambios)))
        # 8. Documento bancario: required again; 7. Constancia and 10. Antecedentes varios: optional
        self.assertIn('doc7', errores(paso6_data={'doc7': ''}))
        self.assertEqual(errores(paso6_data={'doc6': '', 'doc13': ''}), '')
        # 6. Rendiciones: only when the organization took part in earlier programs
        self.assertIn('doc5', errores(paso6_data={'doc5': ''}))
        self.assertEqual(errores(paso5_data={'haParticipado': False, 'historial_proyectos': []},
                                 paso6_data={'doc5': ''}), '')
        # A subsanación that keeps paso 6 locked can't add the documents asked for later...
        datos = self._datos(paso6_data={'doc5': '', 'doc7': ''})
        self.assertEqual(errores_form2a(datos, editable=lambda paso, campo: paso != 'paso6'), [])
        # ...but the ones asked for from the start are still checked
        datos = self._datos(paso6_data={'doc1': ''})
        self.assertIn('doc1', ' '.join(errores_form2a(datos, editable=lambda paso, campo: paso != 'paso6')))

    def test_comuna_del_representante_legal_siempre_arica(self):
        from subvencion.reglas import errores_form2a, fijar_comuna_form2a
        for comuna in ('Camarones', '', None, 'Arica 2'):
            datos = fijar_comuna_form2a(self._datos(paso2_data={'comuna': comuna}))
            self.assertEqual(datos['paso2_data']['comuna'], 'Arica', comuna)
            self.assertEqual(errores_form2a(datos), [], comuna)
        # Forms sent before the comuna was saved have none, and aren't asked for it
        self.assertEqual(errores_form2a(self._datos(paso2_data={'comuna': None})), [])
        # A save without paso 2 doesn't create it
        self.assertNotIn('paso2_data', fijar_comuna_form2a({'paso1_data': {}}))

    def test_fechas_del_certificado_y_del_decreto(self):
        from datetime import timedelta
        from django.utils import timezone
        from subvencion.reglas import errores_form2a
        hoy = timezone.localdate()

        def errores(**paso1):
            return ' '.join(errores_form2a(self._datos(paso1_data=paso1)))
        self.assertEqual(errores(certificado_fecha=(hoy - timedelta(days=180)).isoformat()), '')  # the last day
        self.assertIn('más de 180 días', errores(certificado_fecha=(hoy - timedelta(days=181)).isoformat()))
        self.assertIn('certificado de vigencia no puede ser posterior a hoy',
                      errores(certificado_fecha=(hoy + timedelta(days=1)).isoformat()))
        self.assertEqual(errores(fecha_decreto=hoy.isoformat()), '')
        self.assertIn('decreto o resolución no puede ser posterior a hoy',
                      errores(fecha_decreto=(hoy + timedelta(days=1)).isoformat()))
        manana = self._datos(paso1_data={'fecha_decreto': (hoy + timedelta(days=1)).isoformat()})
        self.assertEqual(errores_form2a(manana, editable=lambda paso, campo: campo != 'fecha_decreto'), [])
        # Sent when it was valid, flagged nothing about it: aging during the review doesn't block the re-envío
        viejo = self._datos(paso1_data={'certificado_fecha': (hoy - timedelta(days=200)).isoformat()})
        self.assertEqual(errores_form2a(viejo, editable=lambda paso, campo: campo != 'certificado_fecha'), [])

    def test_areas_de_destino_y_meses_del_programa_de_caja(self):
        from subvencion.reglas import errores_form2a
        areas = ['Educación y Cultura', 'Turismo, deporte y recreación',
                 'Promoción de la igualdad entre hombres y mujeres.', 'Salud pública y protección del medio ambiente']
        self.assertEqual(errores_form2a(self._datos(paso3_data={'areas_destino': areas[:3]})), [])
        self.assertIn('como máximo 3 áreas', ' '.join(errores_form2a(self._datos(paso3_data={'areas_destino': areas}))))
        meses = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio')
        seis = {'monto_total': '600.000', 'programa_caja': {m: '100.000' for m in meses[:6]}}
        self.assertEqual(errores_form2a(self._datos(paso4_data=seis)), [])
        siete = {'monto_total': '700.000', 'programa_caja': {m: '100.000' for m in meses}}
        self.assertIn('6 meses como máximo', ' '.join(errores_form2a(self._datos(paso4_data=siete))))

    def test_historial_de_proyectos_anteriores(self):
        from django.utils import timezone
        from subvencion.reglas import errores_form2a
        anio = timezone.localdate().year

        def errores(**paso5):
            return ' '.join(errores_form2a(self._datos(paso5_data=paso5)))
        self.assertIn('indique si la organización ha participado', errores(haParticipado=None))
        self.assertEqual(errores(haParticipado=False, historial_proyectos=[]), '')
        self.assertIn('complete al menos un proyecto', errores(historial_proyectos=[]))
        # The website is optional; the rest of the row is not
        self.assertEqual(errores(historial_proyectos=[_proyecto_anterior(website='')]), '')
        self.assertIn('complete todos los datos del proyecto 2',
                      errores(historial_proyectos=[_proyecto_anterior(), _proyecto_anterior(amount='')]))
        self.assertEqual(errores(historial_proyectos=[_proyecto_anterior(anio - 2)]), '')
        self.assertIn('últimos 3 años', errores(historial_proyectos=[_proyecto_anterior(anio - 3)]))
        self.assertIn('últimos 3 años', errores(historial_proyectos=[_proyecto_anterior(anio + 1)]))
        self.assertIn(f'deben ser del año {anio}',
                      errores(historial_proyectos=[_proyecto_anterior(delivery_date=f'{anio - 1}-12-01')]))
        self.assertIn('rendición no puede ser anterior a la entrega', errores(historial_proyectos=[
            _proyecto_anterior(delivery_date=f'{anio}-05-01', submission_date=f'{anio}-04-01')]))
        viejo = self._datos(paso5_data={'historial_proyectos': [_proyecto_anterior(anio - 5)]})
        self.assertEqual(errores_form2a(viejo, editable=lambda paso, campo: paso != 'paso5'), [])


class ReglasForm2BTestCase(TestCase):
    """The lengths and limits of the F-2.B screens, now also on the server."""

    def _datos(self, **cambios):
        import copy
        datos = copy.deepcopy({**PASOS_2B_OK, 'paso7_data': PASO7_2B_OK})
        for paso, valores in cambios.items():
            datos[paso] = {**datos[paso], **valores}
        return datos

    def test_datos_validos(self):
        from subvencion.reglas import errores_form2b
        self.assertEqual(errores_form2b(self._datos(), PASO4_2A_OK), [])

    def test_reglas(self):
        from subvencion.reglas import errores_form2b
        actividad = PASOS_2B_OK['paso5_data']['actividades'][0]
        resultado = PASOS_2B_OK['paso6_data']['resultados'][0]
        casos = [
            ({'paso1_data': {'titulo': 'Corto'}}, 'Paso 1: el título'),
            ({'paso1_data': {'pregunta3': 'Muy breve'}}, '(pregunta 3)'),
            ({'paso2_data': {'objetivoGeneral': 'Breve'}}, 'objetivo general'),
            ({'paso2_data': {'objetivosEspecificos': ['Objetivo específico uno', 'Corto']}}, 'objetivo específico'),
            ({'paso3_data': {'numeroBeneficiariosDirectos': '100001'}}, 'beneficiarios directos debe ser'),
            ({'paso3_data': {'numeroBeneficiariosIndirectos': '1.000'}}, 'beneficiarios indirectos debe ser'),
            ({'paso3_data': {'caracteristicasBeneficiariosDirectos': 'Vecinos'}}, 'características de los beneficiarios directos'),
            ({'paso4_data': {'criteriosSeleccionados': ['genero', 'inclusion']}}, 'criterio de inclusión'),
            ({'paso4_data': {'accionGenero': 'Corta'}}, 'enfoque de género'),
            ({'paso5_data': {'actividades': [{**actividad, 'fechaTermino': '2026-10'}]}}, 'el término no puede ser anterior'),
            ({'paso5_data': {'actividades': [{**actividad, 'fechaInicio': '2026-13'}]}}, 'complete la actividad 1'),
            ({'paso5_data': {'actividades': [{**actividad, 'responsable': 'Yo'}]}}, 'complete la actividad 1'),
            ({'paso5_data': {'planDifusion': {'registroFotografico': 'Fotos', 'mediosDifusion': 'x' * 20,
                                              'hitoComunicacional': 'x' * 20}}}, 'registro fotográfico'),
            ({'paso6_data': {'resultados': [{**resultado, 'mediosVerificacion': 'Lista'}]}}, 'complete el resultado 1'),
            ({'paso6_data': {'resultados': [{**resultado, 'nivelExito': ''}]}}, 'complete el resultado 1'),
            ({'paso1_data': {'informacionRelevante': 'x' * 1501}}, 'información relevante'),
            ({'paso2_data': {'objetivosEspecificos': ['  ']}}, 'falta al menos un objetivo específico'),
            ({'paso5_data': {'actividades': [{'actividad': '', 'fechaInicio': '', 'fechaTermino': '', 'responsable': ''}]}},
             'al menos una actividad'),
            ({'paso5_data': {'actividades': [{**actividad, 'antecedente': 'x' * 201}]}}, 'antecedentes de la actividad 1'),
            ({'paso6_data': {'resultados': [{'resultado': '', 'nivelExito': '', 'mediosVerificacion': ''}]}},
             'al menos un resultado'),
        ]
        for cambios, esperado in casos:
            with self.subTest(cambios=cambios):
                self.assertIn(esperado, ' '.join(errores_form2b(self._datos(**cambios), PASO4_2A_OK)))

    def test_filas_vacias_no_cuentan(self):
        from subvencion.reglas import errores_form2b
        vacia = {'actividad': '', 'fechaInicio': '', 'fechaTermino': '', 'responsable': '', 'antecedente': ''}
        datos = self._datos(paso5_data={'actividades': [*PASOS_2B_OK['paso5_data']['actividades'], vacia]},
                            paso2_data={'objetivosEspecificos': ['Objetivo específico uno', '  ']})
        self.assertEqual(errores_form2b(datos, PASO4_2A_OK), [])

    def test_las_reglas_nuevas_saltan_los_campos_que_no_se_pueden_cambiar(self):
        from subvencion.reglas import errores_form2b
        datos = self._datos(paso1_data={'titulo': 'Corto'}, paso3_data={'caracteristicasBeneficiariosDirectos': 'Vecinos'})
        self.assertEqual(len(errores_form2b(datos, PASO4_2A_OK)), 2)
        self.assertEqual(errores_form2b(datos, PASO4_2A_OK, editable=lambda paso, campo: paso == 'paso7'), [])
        # The amounts must still match: that rule is older than the forms already sent
        distinto = self._datos(paso7_data={'presupuesto': []})
        self.assertIn('debe coincidir', ' '.join(errores_form2b(distinto, PASO4_2A_OK, editable=lambda p, c: False)))


class RutTestCase(TestCase):
    def test_formatear_rut(self):
        from backend.rut import formatear_rut
        for valor in ('76354771-K', '76354771k', '76.354.771-K', ' 76354771-k '):
            self.assertEqual(formatear_rut(valor), '76.354.771-K', valor)
        self.assertEqual(formatear_rut('1234567-8'), '1.234.567-8')
        self.assertEqual(formatear_rut('12345678'), '1.234.567-8')  # rut_completo: number and digit together
        for otro in ('', None, 'AB123456', '12-3'):
            self.assertEqual(formatear_rut(otro), str(otro or ''), otro)

    def test_rut_compacto(self):
        from backend.rut import rut_compacto
        for termino, esperado in (('76.354.771-k', '76354771K'), ('76354771-K', '76354771K'), ('76.354', '76354'),
                                  ('763547', '763547')):
            self.assertEqual(rut_compacto(termino), esperado, termino)
        for otro in ('Club', 'ana@correo.cl', 'PO2612001', '-', ''):
            self.assertIsNone(rut_compacto(otro), otro)


class ListaDeConcursosYBusquedasTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        ahora = timezone.now()
        dia = timezone.timedelta(days=1)
        self.abierto = Concurso.objects.create(nombre='Abierto', descripcion='d', estado='activo',
                                               fecha_apertura=ahora - dia, fecha_cierre=ahora + dia)
        self.proximo = Concurso.objects.create(nombre='Próximo', descripcion='d', estado='activo',
                                               fecha_apertura=ahora + dia, fecha_cierre=ahora + 2 * dia)
        self.vencido = Concurso.objects.create(nombre='Vencido', descripcion='d', estado='activo',
                                               fecha_apertura=ahora - 3 * dia, fecha_cierre=ahora - dia)
        self.vecino = User.objects.create_user(username='vecino', email='vecino@example.com', password='x')
        self.inspector = User.objects.create_user(username='insp', email='insp@example.com', password='x',
                                                  is_inspector=True)
        self.client = APIClient()

    def _lista(self):
        data = self.client.get('/api/concursos/').data
        return data.get('results', data)

    def test_el_postulante_solo_ve_los_concursos_que_reciben_postulaciones(self):
        self.client.force_authenticate(self.vecino)
        concursos = self._lista()
        self.assertEqual([c['nombre'] for c in concursos], ['Abierto'])
        self.assertTrue(concursos[0]['recibe_postulaciones'])
        # The staff sees all of them, and which ones receive postulaciones now
        self.client.force_authenticate(self.inspector)
        recibe = {c['nombre']: c['recibe_postulaciones'] for c in self._lista()}
        self.assertEqual(recibe, {'Abierto': True, 'Próximo': False, 'Vencido': False})

    def test_editar_solo_el_cierre_antes_de_la_apertura_da_un_mensaje(self):
        self.client.force_authenticate(self.inspector)
        cierre = (self.abierto.fecha_apertura - timezone.timedelta(hours=1)).isoformat()
        response = self.client.patch(f'/api/concursos/{self.abierto.id}/', {'fecha_cierre': cierre}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('posterior a la fecha de apertura', str(response.data))

    def test_busqueda_por_rut_con_puntos_o_sin_guion(self):
        p, _, _ = crear_postulacion(self.vecino, self.abierto, estado=estados.ENVIADA, rut_institucion='76354771-K')
        self.client.force_authenticate(self.inspector)
        for termino in ('76.354.771-K', '76354771k', '76354771-K', '76.354', '763547'):
            data = self.client.get('/api/postulaciones/', {'search': termino}).data
            self.assertEqual([x['id'] for x in data['results']], [p.id], termino)
            self.assertEqual(sum(data['conteo_estados'].values()), 1, termino)  # the cards count the same

    def test_busqueda_de_postulantes_por_rut_con_puntos(self):
        self.inspector.can_create_admins = True
        self.inspector.save()
        User.objects.create_user(username='ana', email='ana@example.com', password='x', rut_completo='123456785')
        self.client.force_authenticate(self.inspector)
        for termino in ('12.345.678-5', '12345678-5', '12.345'):
            data = self.client.get('/api/postulantes/', {'search': termino}).data
            self.assertEqual([f['email'] for f in data['results']], ['ana@example.com'], termino)
            self.assertEqual(data['results'][0]['identificacion'], '12.345.678-5')


class UnaPostulacionPorOrganizacionTestCase(TestCase):
    """An organization (the institution's RUT) applies once per concurso, whichever account sends it."""
    RUT = '76354771-K'

    def setUp(self):
        from rest_framework.test import APIClient
        ahora = timezone.now()
        self.concurso = Concurso.objects.create(
            nombre='Fondo', descripcion='d', estado='activo',
            fecha_apertura=ahora - timezone.timedelta(days=1), fecha_cierre=ahora + timezone.timedelta(days=10))
        self.presidenta = User.objects.create_user(username='pres', email='pres@example.com', password='x')
        self.secretario = User.objects.create_user(username='secr', email='secr@example.com', password='x')
        self.tesorera = User.objects.create_user(username='teso', email='teso@example.com', password='x')
        self.client = APIClient()

    def _postulacion(self, usuario, estado=estados.BORRADOR, concurso=None, rut=RUT, **campos):
        p, _, _ = crear_postulacion(usuario, concurso or self.concurso, estado=estado, rut_institucion=rut,
                                    form2a={'paso4_data': PASO4_2A_OK}, form2b={'paso7_data': PASO7_2B_OK}, **campos)
        return p

    def _enviar(self, usuario, concurso=None):
        self.client.force_authenticate(usuario)
        return self.client.post('/api/postulaciones/submit_postulacion/',
                                {'concurso_id': (concurso or self.concurso).id}, format='json')

    def test_otra_cuenta_de_la_misma_organizacion_no_puede_enviar(self):
        self._postulacion(self.presidenta, estado=estados.ENVIADA)
        self._postulacion(self.secretario)
        response = self._enviar(self.secretario)
        self.assertEqual(response.status_code, 400)
        self.assertIn('Esta organización (RUT 76.354.771-K) ya tiene una postulación enviada', response.data['error'])
        self.assertEqual(Postulacion.objects.get(usuario=self.secretario).estado, estados.BORRADOR)
        # Whatever happened to the first one afterwards (admisible, no admisible...), except annulled
        for estado in (estados.EN_REVISION, estados.REQUIERE_SUBSANACION, estados.ADMISIBLE, estados.NO_ADMISIBLE):
            Postulacion.objects.filter(usuario=self.presidenta).update(estado=estado, evaluado_por=self.presidenta,
                                                                       fecha_evaluacion=timezone.now(),
                                                                       fecha_subsanacion=timezone.now())
            self.assertEqual(self._enviar(self.secretario).status_code, 400, estado)

    def test_lo_que_no_bloquea(self):
        # Another account's draft: whoever sends first, the other one can't any more
        self._postulacion(self.presidenta)
        self._postulacion(self.secretario)
        self.assertEqual(self._enviar(self.secretario).status_code, 200)
        self.assertEqual(self._enviar(self.presidenta).status_code, 400)
        # An annulled one, another concurso or another organization don't block
        Postulacion.objects.filter(usuario=self.secretario).update(estado=estados.ANULADA)
        self.assertEqual(self._enviar(self.presidenta).status_code, 200)
        otro = Concurso.objects.create(nombre='Otro', descripcion='d', estado='activo',
                                       fecha_apertura=self.concurso.fecha_apertura, fecha_cierre=self.concurso.fecha_cierre)
        self._postulacion(self.tesorera, concurso=otro)
        self.assertEqual(self._enviar(self.tesorera, otro).status_code, 200)
        self._postulacion(self.tesorera, rut='12345678-5')
        self.assertEqual(self._enviar(self.tesorera).status_code, 200)

    def test_reenvio_de_una_subsanacion(self):
        """Two postulaciones sent before this rule existed can still be corrected and re-sent."""
        self._postulacion(self.presidenta, estado=estados.ENVIADA)
        self._postulacion(self.secretario, estado=estados.REQUIERE_SUBSANACION,
                          observaciones_campos={'form2a': {'paso2': {'telefono': {'motivo': 'Revisar'}}}})
        self.assertEqual(self._enviar(self.secretario).status_code, 200)
        # ...unless the reviewer asked to correct the RUT and it became the other one's
        self._postulacion(self.tesorera, estado=estados.REQUIERE_SUBSANACION,
                          observaciones_campos={'form2a': {'paso1': {'rut': {'motivo': 'RUT mal escrito'}}}})
        response = self._enviar(self.tesorera)
        self.assertEqual(response.status_code, 400)
        self.assertIn('ya tiene una postulación enviada', response.data['error'])

    def test_se_avisa_al_completar_el_f2a(self):
        import json
        from subvencion import datos_ejemplo
        self._postulacion(self.presidenta, estado=estados.ENVIADA)
        datos = datos_ejemplo.form2a('Club Deportivo Arica', 50000)
        datos['paso1_data'].update(rut='76.354.771-K', rut_body='76.354.771', rut_dv='K')
        self.client.force_authenticate(self.secretario)

        def guardar(estado):
            return self.client.post('/api/subvencion/form2a/', {
                'concurso': self.concurso.id, 'estado': estado, **{k: json.dumps(v) for k, v in datos.items()}})
        response = guardar(estados.ENVIADA)
        self.assertEqual(response.status_code, 400)
        self.assertIn('Paso 1: Esta organización (RUT 76.354.771-K) ya tiene una postulación enviada',
                      str(response.data['detail']))
        # A draft still saves: the rule is checked when the form is completed and when it's sent
        self.assertIn(guardar(estados.BORRADOR).status_code, (200, 201))

    def test_consulta(self):
        p = self._postulacion(self.presidenta, estado=estados.ENVIADA)
        self.assertEqual(Postulacion.enviada_de_la_organizacion(self.concurso.id, self.RUT), p)
        self.assertIsNone(Postulacion.enviada_de_la_organizacion(self.concurso.id, self.RUT, excluir=p.pk))
        self.assertIsNone(Postulacion.enviada_de_la_organizacion(self.concurso.id, ''))


class FolioYAnaliticaTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        self.concurso = Concurso.objects.create(
            nombre='Fondo', descripcion='d', estado='activo', fecha_apertura=timezone.now() - timezone.timedelta(days=1),
            fecha_cierre=timezone.now() + timezone.timedelta(days=30))
        self.vecino = User.objects.create_user(username='vecino', email='vecino@example.com', password='x',
                                               primer_nombre='Ana', primer_apellido='Soto')
        self.jefe = User.objects.create_user(username='jefe', email='jefe@example.com', password='x',
                                             is_inspector=True, can_create_admins=True)
        self.client = APIClient()
        self.client.force_authenticate(self.jefe)

    def test_el_folio_usa_el_mes_de_chile(self):
        from datetime import datetime, timezone as dt_timezone
        from unittest import mock
        from django.db import transaction
        # 31 December 2026 at 22:30 in Chile is already 1 January 2027 in UTC
        with mock.patch('django.utils.timezone.now', return_value=datetime(2027, 1, 1, 1, 30, tzinfo=dt_timezone.utc)):
            with transaction.atomic():
                self.assertEqual(Postulacion.generate_folio(self.concurso), 'PO2612001')

    def test_meses_en_espanol_y_exportacion_con_la_hora_de_chile(self):
        import csv, io
        from datetime import datetime
        from openpyxl import load_workbook
        envio = datetime(2026, 12, 9, 15, 54, tzinfo=timezone.get_current_timezone())
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.ENVIADA, fecha_envio=envio,
                                    rut_institucion='76354771-K', nombre_institucion='Club Arica')
        with mock_ahora(datetime(2026, 12, 20, 12, 0, tzinfo=timezone.get_current_timezone())):
            meses = self.client.get('/api/analytics/timeline/').data
        self.assertEqual([m['month_label'] for m in meses], ['Dic 2026'])

        texto = self.client.get('/api/analytics/export/csv/').content.decode('utf-8')
        self.assertTrue(texto.startswith('\ufeff'))  # Excel reads it as UTF-8
        fila = next(csv.DictReader(io.StringIO(texto.lstrip('\ufeff'))))
        self.assertEqual((fila['Fecha Envío'], fila['RUT Institución'], fila['Usuario Nombre']),
                         ('09-12-2026 15:54', '76.354.771-K', 'Ana Soto'))

        hoja = load_workbook(io.BytesIO(self.client.get('/api/analytics/export/excel/').content)).active
        encabezados = [c.value for c in hoja[1]]
        celda = hoja.cell(row=2, column=encabezados.index('Fecha Envío') + 1)
        self.assertEqual(celda.value, datetime(2026, 12, 9, 15, 54))
        self.assertEqual(celda.number_format, 'dd-mm-yyyy hh:mm')
        self.assertEqual(hoja.cell(row=2, column=encabezados.index('Tipo Concurso') + 1).value, 'Ordinario')
        self.assertEqual(p.codigo_folio, hoja.cell(row=2, column=encabezados.index('Folio') + 1).value)

    def test_las_tasas_son_del_total_evaluado_y_el_indice_de_errores_cuenta_el_historial(self):
        from backend.maquina_estados import usuario_sistema
        for n, estado in enumerate((estados.ADMISIBLE, estados.ADMISIBLE, estados.ADMISIBLE, estados.NO_ADMISIBLE,
                                    estados.BORRADOR, estados.BORRADOR, estados.ENVIADA)):
            vecino = User.objects.create_user(username=f'v{n}', email=f'v{n}@example.com', password='x')
            p, _, _ = crear_postulacion(vecino, self.concurso, estado=estado)
            if n == 0:  # corrected after a subsanación and declared admisible afterwards
                HistorialEstado.objects.create(postulacion=p, estado_anterior=estados.EN_REVISION,
                                               estado_nuevo=estados.REQUIERE_SUBSANACION, usuario=usuario_sistema())
        data = self.client.get('/api/analytics/dashboard/').data
        self.assertEqual((data['tasa_admisibilidad'], data['tasa_no_admisibilidad']), (75.0, 25.0))
        self.assertEqual((data['total_recibidas'], data['con_subsanacion'], data['tasa_errores']), (5, 1, 20.0))

    def test_detalle_del_grafico_con_los_mismos_filtros(self):
        from datetime import datetime
        tz = timezone.get_current_timezone()
        for n, creada in enumerate((datetime(2025, 6, 1, 12, tzinfo=tz), datetime(2026, 6, 1, 12, tzinfo=tz))):
            vecino = User.objects.create_user(username=f'v{n}', email=f'v{n}@example.com', password='x',
                                              primer_nombre=f'Vecino{n}')
            p, _, _ = crear_postulacion(vecino, self.concurso, estado=estados.ENVIADA,
                                        nombre_institucion=f'Club {n}', rut_institucion='76354771-K')
            Postulacion.objects.filter(pk=p.pk).update(fecha_creacion=creada, fecha_envio=creada)
        torta = {d['estado']: d['count'] for d in self.client.get('/api/analytics/status/', {'years': '2025'}).data}
        detalle = self.client.get('/api/analytics/postulaciones/', {'estado': estados.ENVIADA, 'years': '2025'}).data
        self.assertEqual(torta[estados.ENVIADA], detalle['total'])
        self.assertEqual(detalle['total'], 1)
        fila = detalle['resultados'][0]
        self.assertEqual((fila['nombre_institucion'], fila['rut_institucion'], fila['usuario_nombre']),
                         ('Club 0', '76.354.771-K', 'Vecino0'))
        self.assertTrue(fila['codigo_folio'])
        self.assertIsNotNone(fila['fecha_envio'])
        # Only the Inspector Jefe and the superadmin see it
        self.client.force_authenticate(self.vecino)
        self.assertEqual(self.client.get('/api/analytics/postulaciones/').status_code, 403)


def mock_ahora(cuando):
    """Freezes timezone.now() (the timeline counts the last 12 months from it)."""
    from unittest import mock
    return mock.patch('django.utils.timezone.now', return_value=cuando)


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


class MigracionEstadosCanonicosTestCase(TransactionTestCase):
    """0012 converts the old state names to the canonical ones, and back."""

    antes = [('backend', '0011_estados_canonicos'), ('subvencion', '0006_estados_canonicos')]
    despues = [('backend', '0012_migrar_estados_canonicos')]

    def _migrar(self, destino):
        from django.db import connection
        from django.db.migrations.executor import MigrationExecutor
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(destino)
        # Include every users migration so the historical user model matches its table
        estado = destino + executor.loader.graph.leaf_nodes('users')
        return executor.loader.project_state(estado).apps

    def tearDown(self):
        from django.core.management import call_command
        call_command('migrate', verbosity=0)

    def test_ida_y_vuelta(self):
        apps = self._migrar(self.antes)
        User_ = apps.get_model('users', 'CustomUser')
        Concurso_ = apps.get_model('backend', 'Concurso')
        Postulacion_ = apps.get_model('backend', 'Postulacion')
        Form2A_ = apps.get_model('subvencion', 'Form2ASubmission')

        concurso = Concurso_.objects.create(nombre='C', descripcion='d')
        viejos = ['borrador', 'enviada', 'revisando', 'subsanacion', 'aprobada', 'rechazada']
        for i, estado in enumerate(viejos):
            user = User_.objects.create(username=f'u{i}', email=f'u{i}@example.com')
            Postulacion_.objects.create(usuario=user, concurso=concurso, estado=estado)
            Form2A_.objects.create(user=user, concurso=concurso, estado=estado)

        apps = self._migrar(self.despues)
        esperados = ['borrador', 'enviada', 'en_revision', 'requiere_subsanacion', 'admisible', 'no_admisible']
        for model in (apps.get_model('backend', 'Postulacion'), apps.get_model('subvencion', 'Form2ASubmission')):
            self.assertEqual(sorted(model.objects.values_list('estado', flat=True)), sorted(esperados))

        apps = self._migrar(self.antes)
        for model in (apps.get_model('backend', 'Postulacion'), apps.get_model('subvencion', 'Form2ASubmission')):
            self.assertEqual(sorted(model.objects.values_list('estado', flat=True)), sorted(viejos))


class FormulariosLigadosAPostulacionTestCase(TestCase):
    """The postulación is created in borrador when the concurso is picked; forms live inside it (1:1)."""

    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        self.inspector.is_inspector = True
        self.inspector.save()
        now = timezone.now()
        self.concurso = Concurso.objects.create(
            nombre='Abierto', descripcion='Test', estado='activo',
            fecha_apertura=now - timezone.timedelta(days=1), fecha_cierre=now + timezone.timedelta(days=10),
        )

    def _iniciar(self, concurso=None):
        self.client.force_authenticate(self.vecino)
        return self.client.post('/api/postulaciones/iniciar/', {'concurso_id': (concurso or self.concurso).id}, format='json')

    def test_iniciar_crea_un_solo_borrador(self):
        primera = self._iniciar()
        self.assertEqual(primera.status_code, 201, primera.content)
        self.assertEqual(primera.data['estado'], estados.BORRADOR)
        self.assertIsNone(primera.data['codigo_folio'])
        segunda = self._iniciar()
        self.assertEqual(segunda.status_code, 200)
        self.assertEqual(segunda.data['id'], primera.data['id'])
        self.assertEqual(Postulacion.objects.filter(usuario=self.vecino).count(), 1)

    def test_iniciar_rechaza_concurso_cerrado(self):
        cerrado = Concurso.objects.create(
            nombre='Cerrado', descripcion='Test', estado='activo',
            fecha_apertura=timezone.now() - timezone.timedelta(days=10),
            fecha_cierre=timezone.now() - timezone.timedelta(days=1),
        )
        self.assertEqual(self._iniciar(cerrado).status_code, 400)
        self.assertFalse(Postulacion.objects.filter(concurso=cerrado).exists())

    def test_guardar_borrador_crea_la_postulacion_y_el_formulario(self):
        import json
        self.client.force_authenticate(self.vecino)
        response = self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id, 'estado': estados.BORRADOR, 'paso1_data': json.dumps({'institucion': 'X'}),
        })
        self.assertEqual(response.status_code, 201, response.content)
        postulacion = Postulacion.objects.get(usuario=self.vecino, concurso=self.concurso)
        self.assertEqual(postulacion.estado, estados.BORRADOR)
        self.assertEqual(postulacion.form2a.paso1_data, {'institucion': 'X'})
        self.assertEqual(response.data['postulacion'], postulacion.id)
        self.assertEqual(response.data['concurso'], self.concurso.id)
        self.assertTrue(response.data['editable'])
        self.assertFalse(response.data['completado'])

        # A second save updates the same form instead of creating another
        self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id, 'estado': estados.BORRADOR, 'paso1_data': json.dumps({'institucion': 'Y'}),
        })
        postulacion.form2a.refresh_from_db()
        self.assertEqual(postulacion.form2a.paso1_data, {'institucion': 'Y'})

    def test_telefonos_se_guardan_como_8_digitos(self):
        import json
        self.client.force_authenticate(self.vecino)
        response = self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id, 'estado': estados.BORRADOR,
            'paso1_data': json.dumps({'telefono': '+56 9 1234 5678', 'directiva': [{'cargo': 'Presidente', 'telefono': '987654321'}]}),
            'paso2_data': json.dumps({'telefono': '1122 3344'}),
        })
        self.assertEqual(response.status_code, 201, response.content)
        form = Postulacion.objects.get(usuario=self.vecino, concurso=self.concurso).form2a
        self.assertEqual(form.paso1_data['telefono'], '12345678')
        self.assertEqual(form.paso1_data['directiva'][0]['telefono'], '87654321')
        self.assertEqual(form.paso2_data['telefono'], '11223344')

    def test_comuna_del_representante_se_guarda_siempre_como_arica(self):
        import json
        self.client.force_authenticate(self.vecino)
        response = self.client.post('/api/subvencion/form2a/', {
            'concurso': self.concurso.id, 'estado': estados.BORRADOR,
            'paso2_data': json.dumps({'domicilio': 'Calle 1', 'comuna': 'Camarones'}),
        })
        self.assertEqual(response.status_code, 201, response.content)
        form = Postulacion.objects.get(usuario=self.vecino, concurso=self.concurso).form2a
        self.assertEqual(form.paso2_data, {'domicilio': 'Calle 1', 'comuna': 'Arica'})

    def test_formulario_completado_queda_bloqueado(self):
        postulacion, form2a, _ = crear_postulacion(self.vecino, self.concurso, completados=False, form2b=False)
        postulacion.marcar_formulario('form2a', True)
        postulacion.save()
        self.client.force_authenticate(self.vecino)
        response = self.client.patch(f'/api/subvencion/form2a/{form2a.id}/', {'paso1_data': {'x': 1}}, format='json')
        self.assertEqual(response.status_code, 403)

    def test_listado_del_revisor_ignora_borradores(self):
        borrador, _, _ = crear_postulacion(self.vecino, self.concurso)
        otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='2')
        enviada, _, _ = crear_postulacion(otro, self.concurso, estado=estados.ENVIADA)
        self.client.force_authenticate(self.inspector)
        data = self.client.get('/api/postulaciones/').data
        ids = {p['id'] for p in data.get('results', data)}
        self.assertEqual(ids, {enviada.id})
        stats = self.client.get('/api/admin/stats/').data
        self.assertEqual(stats['totalPostulaciones'], 1)
        # The applicant still sees their own draft
        self.client.force_authenticate(self.vecino)
        data = self.client.get('/api/postulaciones/').data
        self.assertEqual({p['id'] for p in data.get('results', data)}, {borrador.id})

    def test_concurso_con_borrador_sigue_disponible(self):
        crear_postulacion(self.vecino, self.concurso)
        self.client.force_authenticate(self.vecino)
        ids = {c['id'] for c in self.client.get('/api/concursos-disponibles/').data}
        self.assertIn(self.concurso.id, ids)


class MigracionFormulariosPostulacionTestCase(TransactionTestCase):
    """subvencion 0007-0009 link every form to its postulación, creating one for orphans, and back."""

    antes = [('subvencion', '0006_estados_canonicos'), ('backend', '0012_migrar_estados_canonicos')]
    despues = [('subvencion', '0009_formularios_sin_estado_propio')]

    def _migrar(self, destino):
        from django.db import connection
        from django.db.migrations.executor import MigrationExecutor
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(destino)
        return executor.loader.project_state(destino + executor.loader.graph.leaf_nodes('users')).apps

    def tearDown(self):
        from django.core.management import call_command
        call_command('migrate', verbosity=0)

    def test_enlaza_crea_huerfanos_y_revierte(self):
        from io import StringIO
        from contextlib import redirect_stdout
        apps = self._migrar(self.antes)
        User_ = apps.get_model('users', 'CustomUser')
        Concurso_ = apps.get_model('backend', 'Concurso')
        Postulacion_ = apps.get_model('backend', 'Postulacion')
        Form2A_ = apps.get_model('subvencion', 'Form2ASubmission')
        Form2B_ = apps.get_model('subvencion', 'Form2BSubmission')

        concurso = Concurso_.objects.create(nombre='C', descripcion='d')
        enviada = timezone.now() - timezone.timedelta(days=3)
        # 1) Postulación in review with both forms
        u1 = User_.objects.create(username='u1', email='u1@example.com')
        p1 = Postulacion_.objects.create(usuario=u1, concurso=concurso, estado='en_revision')
        Form2A_.objects.create(user=u1, concurso=concurso, estado='en_revision', fecha_envio=enviada)
        Form2B_.objects.create(user=u1, concurso=concurso, estado='en_revision', fecha_envio=enviada)
        # 2) Orphan forms (no postulación): F-2.A sent, F-2.B still a draft
        u2 = User_.objects.create(username='u2', email='u2@example.com')
        Form2A_.objects.create(user=u2, concurso=concurso, estado='enviada', fecha_envio=enviada)
        Form2B_.objects.create(user=u2, concurso=concurso, estado='borrador')
        # 3) Subsanación: only the F-2.A was unlocked
        u3 = User_.objects.create(username='u3', email='u3@example.com')
        Postulacion_.objects.create(usuario=u3, concurso=concurso, estado='requiere_subsanacion',
                                    form2a_completado=True, form2b_completado=True)
        Form2A_.objects.create(user=u3, concurso=concurso, estado='requiere_subsanacion')
        Form2B_.objects.create(user=u3, concurso=concurso, estado='enviada')

        salida = StringIO()
        with redirect_stdout(salida):
            apps = self._migrar(self.despues)
        self.assertIn('F-2.A=1, F-2.B=1; postulaciones borrador creadas para ellos: 1', salida.getvalue())

        Postulacion_ = apps.get_model('backend', 'Postulacion')
        Form2A_ = apps.get_model('subvencion', 'Form2ASubmission')
        self.assertEqual(Form2A_.objects.count(), 3)
        p1 = Postulacion_.objects.get(pk=p1.pk)
        self.assertTrue(p1.form2a_completado and p1.form2b_completado)
        self.assertEqual(p1.form2a_fecha_completado, enviada)
        p2 = Postulacion_.objects.get(usuario_id=u2.pk)
        self.assertEqual(p2.estado, 'borrador')
        self.assertTrue(p2.form2a_completado)
        self.assertFalse(p2.form2b_completado)
        p3 = Postulacion_.objects.get(usuario_id=u3.pk)
        self.assertFalse(p3.form2a_completado)
        self.assertTrue(p3.form2b_completado)

        apps = self._migrar(self.antes)
        Form2A_ = apps.get_model('subvencion', 'Form2ASubmission')
        Form2B_ = apps.get_model('subvencion', 'Form2BSubmission')
        self.assertEqual(Form2A_.objects.get(user_id=u1.pk).estado, 'en_revision')
        self.assertEqual(Form2A_.objects.get(user_id=u2.pk).estado, 'enviada')
        self.assertEqual(Form2B_.objects.get(user_id=u2.pk).estado, 'borrador')
        self.assertEqual(Form2A_.objects.get(user_id=u3.pk).estado, 'requiere_subsanacion')
        self.assertEqual(Form2A_.objects.get(user_id=u1.pk).concurso_id, concurso.pk)


@AJUSTES_CORREO
class MaquinaDeEstadosTestCase(TestCase):
    """Single state machine: allowed transitions, history, associated fields, locking and notifications."""

    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.otro = User.objects.create_user(username='otro', email='o@example.com', password='x', rut='2')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3',
                                                  primer_nombre='Ines', primer_apellido='Pector')
        self.inspector.is_inspector = True
        self.inspector.save()
        now = timezone.now()
        self.concurso = Concurso.objects.create(
            nombre='Abierto', descripcion='Test', estado='activo',
            fecha_apertura=now - timezone.timedelta(days=1), fecha_cierre=now + timezone.timedelta(days=10),
        )
        self.postulacion, _, _ = crear_postulacion(
            self.vecino, self.concurso, estado=estados.EN_REVISION,
            form2a={'paso4_data': PASO4_2A_OK}, form2b={'paso7_data': PASO7_2B_OK},
        )

    def test_tabla_de_transiciones(self):
        e, M, S, V = estados, estados.ORIGEN_MANUAL, estados.ORIGEN_ENVIO, estados.ORIGEN_SISTEMA_VENCIMIENTO
        permitidas = {
            (e.BORRADOR, e.ENVIADA, S),
            (e.ENVIADA, e.EN_REVISION, M),
            (e.EN_REVISION, e.REQUIERE_SUBSANACION, M),
            (e.EN_REVISION, e.ADMISIBLE, M),
            (e.EN_REVISION, e.NO_ADMISIBLE, M),
            (e.REQUIERE_SUBSANACION, e.ENVIADA, S),
            (e.REQUIERE_SUBSANACION, e.NO_ADMISIBLE, V),
            (e.BORRADOR, e.ANULADA, M),
            (e.ENVIADA, e.ANULADA, M),
        }
        todos = [valor for valor, _ in e.ESTADOS_POSTULACION]
        origenes = [valor for valor, _ in e.ORIGENES]
        for actual in todos:
            for nuevo in todos:
                for origen in origenes:
                    self.assertEqual(e.puede_pasar(actual, nuevo, origen), (actual, nuevo, origen) in permitidas,
                                     (actual, nuevo, origen))
        for final in e.FINALES:
            self.assertEqual(e.TRANSICIONES[final], {})

    def test_registra_historial_y_campos_asociados(self):
        from backend.maquina_estados import cambiar_estado
        cambiar_estado(self.postulacion, estados.REQUIERE_SUBSANACION, self.inspector, motivo='Corregir RUT',
                       observaciones={'form2a': {'paso2': {'rut': {'motivo': 'x'}}}}, desbloquear=['form2a'])
        p = self.postulacion
        self.assertEqual(p.estado, estados.REQUIERE_SUBSANACION)  # the passed instance is refreshed
        self.assertEqual(p.comentarios_admin, 'Corregir RUT')
        self.assertEqual(p.evaluado_por, self.inspector)
        self.assertIsNotNone(p.fecha_subsanacion)
        self.assertFalse(p.form2a_completado)
        self.assertTrue(p.form2b_completado)
        fila = p.historial.last()
        self.assertEqual((fila.estado_anterior, fila.estado_nuevo), (estados.EN_REVISION, estados.REQUIERE_SUBSANACION))
        self.assertEqual((fila.usuario, fila.motivo, fila.origen), (self.inspector, 'Corregir RUT', estados.ORIGEN_MANUAL))

    def test_transicion_invalida_no_cambia_nada(self):
        from backend.maquina_estados import cambiar_estado, TransicionInvalida
        cambiar_estado(self.postulacion, estados.ADMISIBLE, self.inspector)
        filas = self.postulacion.historial.count()
        with self.assertRaises(TransicionInvalida):
            cambiar_estado(self.postulacion, estados.EN_REVISION, self.inspector)
        self.assertEqual(self.postulacion.estado, estados.ADMISIBLE)
        self.assertEqual(self.postulacion.historial.count(), filas)

    def test_dos_evaluaciones_simultaneas_solo_una_se_confirma(self):
        """Both reviewers loaded the postulación in review; the second decision is checked on the locked row."""
        from backend.maquina_estados import cambiar_estado, TransicionInvalida
        revisor_a = Postulacion.objects.get(pk=self.postulacion.pk)
        revisor_b = Postulacion.objects.get(pk=self.postulacion.pk)
        cambiar_estado(revisor_a, estados.ADMISIBLE, self.inspector)
        self.assertEqual(revisor_b.estado, estados.EN_REVISION)  # stale copy
        with self.assertRaises(TransicionInvalida):
            cambiar_estado(revisor_b, estados.NO_ADMISIBLE, self.inspector, motivo='x')
        self.postulacion.refresh_from_db()
        self.assertEqual(self.postulacion.estado, estados.ADMISIBLE)
        self.assertEqual(self.postulacion.historial.filter(estado_nuevo__in=estados.RESUELTOS).count(), 1)

    def test_la_api_responde_409_a_la_segunda_evaluacion(self):
        self.client.force_authenticate(self.inspector)
        url = f'/api/postulaciones/{self.postulacion.id}/evaluate/'
        self.assertEqual(self.client.post(url, {'accion': estados.DECLARAR_ADMISIBLE}, format='json').status_code, 200)
        segunda = self.client.post(url, {'accion': estados.DECLARAR_NO_ADMISIBLE, 'comentarios': 'x'}, format='json')
        self.assertEqual(segunda.status_code, 409)
        self.assertIn('No se puede pasar', segunda.data['error'])

    def test_el_correo_sale_despues_del_commit(self):
        from django.core import mail
        from backend.maquina_estados import cambiar_estado
        with self.captureOnCommitCallbacks() as callbacks:
            cambiar_estado(self.postulacion, estados.ADMISIBLE, self.inspector)
            self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(len(mail.outbox), 0)  # nothing sent while the transaction is open
        with self.captureOnCommitCallbacks(execute=True):  # "commit": run what was deferred
            for callback in callbacks:
                callback()
        self.assertEqual(len(mail.outbox), 1)

    def test_vencimiento_registra_historial_del_sistema(self):
        from io import StringIO
        from django.core.management import call_command
        Postulacion.objects.filter(pk=self.postulacion.pk).update(
            estado=estados.REQUIERE_SUBSANACION, fecha_subsanacion=timezone.now() - timezone.timedelta(days=16))
        call_command('expire_subsanaciones', stdout=StringIO())
        self.postulacion.refresh_from_db()
        self.assertEqual(self.postulacion.estado, estados.NO_ADMISIBLE)
        fila = self.postulacion.historial.last()
        self.assertIsNone(fila.usuario)
        self.assertEqual(fila.origen, estados.ORIGEN_SISTEMA_VENCIMIENTO)
        self.assertTrue(self.postulacion.comentarios_admin.startswith(Postulacion.MOTIVO_VENCIMIENTO))
        self.assertTrue(self.postulacion.vencida_por_plazo)
        self.client.force_authenticate(self.inspector)
        r = self.client.get(f'/api/postulaciones/{self.postulacion.id}/')
        self.assertTrue(r.data['vencida_por_plazo'])

    def test_iniciar_registra_la_creacion(self):
        nueva = Concurso.objects.create(
            nombre='Otro', descripcion='Test', estado='activo',
            fecha_apertura=timezone.now() - timezone.timedelta(days=1),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        postulacion, creada = Postulacion.iniciar(self.vecino, nueva)
        self.assertTrue(creada)
        fila = postulacion.historial.get()
        self.assertEqual((fila.estado_anterior, fila.estado_nuevo, fila.origen), ('', estados.BORRADOR, estados.ORIGEN_SISTEMA))
        Postulacion.iniciar(self.vecino, nueva)
        self.assertEqual(postulacion.historial.count(), 1)

    def test_endpoint_historial_y_permisos(self):
        from backend.maquina_estados import cambiar_estado
        cambiar_estado(self.postulacion, estados.REQUIERE_SUBSANACION, self.inspector, motivo='Corregir')
        url = f'/api/postulaciones/{self.postulacion.id}/historial/'

        self.client.force_authenticate(self.inspector)
        filas = self.client.get(url).data
        self.assertEqual(filas[-1]['estado_nuevo'], estados.REQUIERE_SUBSANACION)
        self.assertEqual(filas[-1]['estado_nuevo_label'], 'Requiere subsanación')
        self.assertEqual(filas[-1]['usuario_nombre'], 'Ines Pector')
        self.assertEqual(filas[-1]['motivo'], 'Corregir')

        self.client.force_authenticate(self.vecino)
        filas = self.client.get(url).data
        self.assertEqual(filas[-1]['usuario_nombre'], 'Municipalidad')  # reviewer names stay internal

        self.client.force_authenticate(self.otro)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(url, {}, format='json').status_code, 405)

    def test_ningun_otro_codigo_asigna_el_estado(self):
        """Only backend/maquina_estados.py may assign Postulacion.estado."""
        import re
        from pathlib import Path
        raiz = Path(__file__).resolve().parent.parent
        patron = re.compile(r'\.estado\s*=(?!=)')
        excluidos = {'maquina_estados.py', 'tests.py'}
        ofensores = []
        for archivo in list((raiz / 'backend').rglob('*.py')) + list((raiz / 'subvencion').rglob('*.py')):
            if 'migrations' in archivo.parts or archivo.name in excluidos:
                continue
            for n, linea in enumerate(archivo.read_text(encoding='utf-8').splitlines(), 1):
                if patron.search(linea):
                    ofensores.append(f'{archivo.relative_to(raiz)}:{n}: {linea.strip()}')
        self.assertEqual(ofensores, [])


class MigracionHistorialInicialTestCase(TransactionTestCase):
    """0014 creates one 'sistema / migración' history row per existing postulación, and removes them on reverse."""

    def _migrar(self, destino):
        from django.db import connection
        from django.db.migrations.executor import MigrationExecutor
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(destino)
        return executor.loader.project_state(destino + executor.loader.graph.leaf_nodes('users')).apps

    def tearDown(self):
        from django.core.management import call_command
        call_command('migrate', verbosity=0)

    def test_crea_y_revierte(self):
        from io import StringIO
        from contextlib import redirect_stdout
        apps = self._migrar([('backend', '0013_historialestado')])
        User_ = apps.get_model('users', 'CustomUser')
        Concurso_ = apps.get_model('backend', 'Concurso')
        Postulacion_ = apps.get_model('backend', 'Postulacion')
        concurso = Concurso_.objects.create(nombre='C', descripcion='d')
        for i, estado in enumerate([estados.BORRADOR, estados.EN_REVISION, estados.ADMISIBLE]):
            user = User_.objects.create(username=f'u{i}', email=f'u{i}@example.com')
            Postulacion_.objects.create(usuario=user, concurso=concurso, estado=estado)

        with redirect_stdout(StringIO()):
            apps = self._migrar([('backend', '0014_historial_inicial')])
        HistorialEstado_ = apps.get_model('backend', 'HistorialEstado')
        filas = HistorialEstado_.objects.all()
        self.assertEqual(filas.count(), 3)
        self.assertEqual({f.estado_nuevo for f in filas}, {estados.BORRADOR, estados.EN_REVISION, estados.ADMISIBLE})
        self.assertTrue(all(f.origen == 'sistema' and f.motivo == 'migración' and f.usuario_id is None for f in filas))

        apps = self._migrar([('backend', '0013_historialestado')])
        self.assertEqual(apps.get_model('backend', 'HistorialEstado').objects.count(), 0)


# Complete, frontend-shaped data for every step (valid against the v1 schemas)
FORM2A_COMPLETO = {
    'paso1_data': {
        'concurso_id': '1', 'institucion': 'Junta de Vecinos Las Palmas', 'numero_decreto': '123',
        'entidad_decreto': 'Registro Civil', 'entidad_decreto_otro': '', 'fecha_decreto': '2020-01-01',
        'rut_body': '76.354.771', 'rut_dv': 'K', 'rut': '76.354.771-K', 'domicilio': 'Calle 1',
        'telefono': '12345678', 'correo': 'a@b.cl', 'correo_confirmacion': 'a@b.cl',
        'banco': 'BE', 'banco_otro': '', 'tipo_cuenta': 'Corriente', 'numero_cuenta': '123456',
        'objetivos': 'Objetivos', 'certificado_numero': '55', 'certificado_fecha': '2026-11-01',
        'certificado_institucion': 'Registro Civil',
        'directiva': [{'cargo': 'Presidente', 'nombre': 'Ana', 'cedula': '11.111.111-1', 'cedula_body': '11.111.111',
                       'cedula_dv': '1', 'telefono': '11111111'}] + _directiva()[1:],
    },
    'paso2_data': {'concurso_id': 1, 'nombre': 'Ana', 'rut_body': '12.345.678', 'rut_dv': '5', 'rut': '12.345.678-5',
                   'domicilio': 'Calle 1', 'comuna': 'Arica', 'telefono': '12345678', 'correo': 'r@b.cl',
                   'correo_confirmacion': 'r@b.cl', 'documento_representacion': 'uploads/x.pdf'},
    'paso3_data': {'areas_destino': ['Educación y Cultura'], 'colaboracion_municipal': 'Texto'},
    'paso4_data': {'monto_total': '50.000', 'numero_cuotas': '1', 'plazo_maximo': '10 días hábiles antes de la siguiente cuota.',
                   'programa_caja': {'enero': '50.000', 'febrero': ''}},
    'paso5_data': {'haParticipado': True, 'historial_proyectos': [
        {'year': '2024', 'project': 'P', 'financing': 'F', 'amount': '100.000', 'delivery_date': '2024-05-01',
         'submission_date': '2024-06-01', 'website': 'https://x.cl'}]},
    'paso6_data': {'no_residente': False, 'doc1': 'uploads/a.pdf', 'doc13': 'uploads/b.pdf'},
}
FORM2B_COMPLETO = {
    'paso1_data': {'titulo': 'Proyecto', 'pregunta1': 'a', 'pregunta2': 'b', 'pregunta3': 'c', 'pregunta4': 'd',
                   'informacionRelevante': ''},
    'paso2_data': {'objetivoGeneral': 'General', 'objetivosEspecificos': ['Uno', 'Dos']},
    'paso3_data': {'numeroBeneficiariosDirectos': '40', 'caracteristicasBeneficiariosDirectos': 'x',
                   'numeroBeneficiariosIndirectos': '120', 'caracteristicasBeneficiariosIndirectos': 'y'},
    'paso4_data': {'criteriosSeleccionados': ['genero', 'ambiental'], 'accionGenero': 'Acción',
                   'accionesAmbiental': {'medida': 'm', 'accion': 'a'}, 'accionesInclusion': {'accion1': '', 'accion2': ''}},
    'paso5_data': {'actividades': [{'actividad': 'T', 'fechaInicio': '2026-11', 'fechaTermino': '2026-12',
                                    'responsable': 'D', 'antecedente': ''}],
                   'planDifusion': {'registroFotografico': '', 'mediosDifusion': '', 'hitoComunicacional': ''}},
    'paso6_data': {'resultados': [{'resultado': 'R', 'nivelExito': '80', 'mediosVerificacion': 'L'}]},
    'paso7_data': {**PASO7_2B_OK, 'cotizaciones': {'0': ['uploads/c.pdf']},
                   'justificacionServicios': {'descripcion': '', 'archivos': []},
                   'cotizacion_cat0_file0': 'uploads/c.pdf', 'servicios_file_0': 'uploads/s.pdf'},
}


class EsquemasJSONTestCase(TestCase):
    """Versioned JSON Schemas per step: types, catalogs, unknown keys, mandatory fields only on send."""

    def test_los_esquemas_cargan_y_aceptan_datos_del_frontend(self):
        from subvencion import esquemas
        from jsonschema import Draft202012Validator
        for form_key, pasos in esquemas.PASOS.items():
            for paso in pasos:
                Draft202012Validator.check_schema(esquemas.cargar(form_key, 1, paso))
        self.assertEqual(esquemas.errores_formulario('form2a', FORM2A_COMPLETO, completo=True), {})
        self.assertEqual(esquemas.errores_formulario('form2b', FORM2B_COMPLETO, completo=True), {})

    def test_borrador_incompleto_es_valido_pero_al_enviar_no(self):
        from subvencion import esquemas
        borrador = {'paso1_data': {'titulo': '', 'pregunta1': 'algo'}}
        self.assertEqual(esquemas.errores_formulario('form2b', borrador), {})
        errores = esquemas.errores_formulario('form2b', borrador, completo=True)
        self.assertEqual(errores['paso1.titulo'], 'Campo obligatorio.')
        self.assertEqual(errores['paso1.pregunta2'], 'Campo obligatorio.')
        self.assertEqual(errores['paso7'], 'Falta este paso del formulario.')

    def test_mensajes_de_esquema_siempre_en_espanol(self):
        from types import SimpleNamespace
        from subvencion.esquemas import _mensaje
        # jsonschema writes its own messages in English: they never reach the user
        ingles = SimpleNamespace(validator='format', validator_value='email', message="'x' is not a 'email'")
        self.assertEqual(_mensaje(ingles), 'Valor inválido.')
        self.assertEqual(_mensaje(SimpleNamespace(validator='minLength', validator_value=3, message='')), 'Mínimo 3 caracteres.')

    def test_errores_por_campo(self):
        from subvencion import esquemas
        errores = esquemas.errores_formulario('form2a', {
            'paso1_data': {'banco': 'XX', 'institucion': 'x' * 300, 'telefono': 'abc', 'inventado': 1,
                           'directiva': [{'cargo': 'P', 'extra': 'x'}]},
            'paso3_data': {'areas_destino': ['No existe']},
        })
        self.assertEqual(errores['paso1.banco'], 'Valor no permitido.')
        self.assertEqual(errores['paso1.institucion'], 'Máximo 255 caracteres.')
        self.assertEqual(errores['paso1.telefono'], 'Formato inválido.')
        self.assertEqual(errores['paso1.inventado'], 'Campo no permitido.')
        self.assertEqual(errores['paso1.directiva[0].extra'], 'Campo no permitido.')
        self.assertEqual(errores['paso3.areas_destino[0]'], 'Valor no permitido.')

    def test_la_api_rechaza_claves_desconocidas_con_errores_por_campo(self):
        import json
        vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        concurso = Concurso.objects.create(
            nombre='C', descripcion='d', estado='activo',
            fecha_apertura=timezone.now() - timezone.timedelta(days=1),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )
        from rest_framework.test import APIClient
        client = APIClient()
        client.force_authenticate(vecino)
        response = client.post('/api/subvencion/form2a/', {
            'concurso': concurso.id, 'estado': estados.BORRADOR,
            'paso1_data': json.dumps({'institucion': 'X', 'clave_rara': 'y'}),
        })
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['campos']['paso1.clave_rara'], 'Campo no permitido.')
        self.assertFalse(Postulacion.objects.filter(usuario=vecino).exists())  # nothing saved

    def test_migrar_form_mecanismo_de_versiones(self):
        from unittest import mock
        from subvencion import esquemas
        vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        concurso = Concurso.objects.create(nombre='C', descripcion='d', estado='activo')
        _, _, form = crear_postulacion(vecino, concurso, form2a=False, form2b={'paso1_data': {'titulo': 'T'}})
        self.assertEqual(form.schema_version, 1)

        # 1 -> 1: no-op example
        esquemas.migrar_form(form, 1, 1)
        self.assertEqual((form.schema_version, form.paso1_data), (1, {'titulo': 'T'}))

        with self.assertRaises(ValueError):
            esquemas.migrar_form(form, 2, 2)   # form is not in v2
        with self.assertRaises(ValueError):
            esquemas.migrar_form(form, 1, 3)   # v3 doesn't exist

        # How a future v2 plugs in: a registered step rewrites the data and bumps the version
        def v1_a_v2(f):
            f.paso1_data = {**f.paso1_data, 'titulo_corto': f.paso1_data['titulo'][:10]}
        with mock.patch.object(esquemas, 'SCHEMA_VERSION_ACTUAL', 2), \
                mock.patch.dict(esquemas.MIGRACIONES, {('form2b', 1): v1_a_v2}):
            esquemas.migrar_form(form, 1, 2)
        self.assertEqual(form.schema_version, 2)
        self.assertEqual(form.paso1_data['titulo_corto'], 'T')


class ColumnasPromovidasTestCase(TestCase):
    """rut / institución / monto / título live in Postulacion columns, synced on every form save."""

    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        self.inspector.is_inspector = True
        self.inspector.save()
        self.concurso = Concurso.objects.create(
            nombre='C', descripcion='d', estado='activo',
            fecha_apertura=timezone.now() - timezone.timedelta(days=1),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )

    def _guardar(self, form, **pasos):
        import json
        self.client.force_authenticate(self.vecino)
        return self.client.post(f'/api/subvencion/{form}/', {
            'concurso': self.concurso.id, 'estado': estados.BORRADOR,
            **{k: json.dumps(v) for k, v in pasos.items()},
        })

    def test_se_sincronizan_al_guardar(self):
        self.assertEqual(self._guardar('form2a', paso1_data={'institucion': ' Club Deportivo Arica ', 'rut': '76.354.771-k'},
                                       paso4_data={'monto_total': '1.500.000'}).status_code, 201)
        self.assertEqual(self._guardar('form2b', paso1_data={'titulo': 'Escuela de fútbol'}).status_code, 201)
        p = Postulacion.objects.get(usuario=self.vecino)
        self.assertEqual(p.nombre_institucion, 'Club Deportivo Arica')
        self.assertEqual(p.rut_institucion, '76354771-K')
        self.assertEqual(p.monto_solicitado, 1500000)
        self.assertEqual(p.titulo_proyecto, 'Escuela de fútbol')
        self.assertEqual(p.form2a.schema_version, 1)

        self._guardar('form2a', paso1_data={'institucion': 'Otro nombre', 'rut': ''}, paso4_data={'monto_total': ''})
        p.refresh_from_db()
        self.assertEqual((p.nombre_institucion, p.rut_institucion, p.monto_solicitado), ('Otro nombre', '', None))

    def test_exportaciones_respetan_los_mismos_filtros_que_el_tablero(self):
        import csv
        import io
        from datetime import datetime
        from openpyxl import load_workbook
        concurso = Concurso.objects.create(
            nombre='Filtros', descripcion='d', estado='activo', fecha_apertura=timezone.now(),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10))
        # Local time: the last moment of one day and the first of the next one
        tz = timezone.get_current_timezone()
        fechas = [datetime(2025, 3, 10, 23, 59, 59, 500000, tzinfo=tz),
                  datetime(2025, 3, 11, 0, 0, tzinfo=tz), datetime(2026, 1, 5, 12, 0, tzinfo=tz)]
        for n, fecha in enumerate(fechas):
            vecino = User.objects.create_user(username=f'vx{n}', email=f'vx{n}@example.com', password='x', rut=f'77{n}')
            postulacion, _ = Postulacion.iniciar(vecino, concurso)
            Postulacion.objects.filter(pk=postulacion.pk).update(fecha_creacion=fecha)
        self.inspector.can_create_admins = True  # the analytics is only for the Inspector Jefe
        self.inspector.save()
        self.client.force_authenticate(self.inspector)
        for filtros, esperado in (
            ({}, 3), ({'fecha_desde': '2099-01-01'}, 0), ({'fecha_hasta': '2025-03-10'}, 1),
            ({'fecha_desde': '2025-03-11'}, 2), ({'fecha_desde': '2025-03-10', 'fecha_hasta': '2025-03-11'}, 2),
            ({'years': '2025'}, 2), ({'years': '2025', 'fecha_desde': '2025-03-11'}, 1), ({'estados': 'admisible'}, 0),
        ):
            with self.subTest(filtros=filtros):
                params = {'concurso': concurso.id, **filtros}
                tablero = self.client.get('/api/analytics/dashboard/', params).data['total_postulaciones']
                texto = self.client.get('/api/analytics/export/csv/', params).content.decode('utf-8')
                filas_csv = len(list(csv.reader(io.StringIO(texto)))) - 1
                excel = self.client.get('/api/analytics/export/excel/', params).content
                filas_excel = load_workbook(io.BytesIO(excel)).active.max_row - 1
                self.assertEqual((tablero, filas_csv, filas_excel), (esperado,) * 3)

    def test_busqueda_y_exportacion_usan_las_columnas(self):
        import csv, io
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.ENVIADA,
                                    nombre_institucion='Club Deportivo Arica', rut_institucion='76354771-K',
                                    titulo_proyecto='Escuela de fútbol', monto_solicitado=50000)
        self.client.force_authenticate(self.inspector)
        for termino in ('deportivo', '76354771', 'fútbol'):
            data = self.client.get('/api/postulaciones/', {'search': termino}).data
            self.assertEqual([x['id'] for x in data.get('results', data)], [p.id], termino)
        data = self.client.get('/api/postulaciones/', {'search': 'inexistente'}).data
        self.assertEqual(data.get('results', data), [])

        self.inspector.can_create_admins = True  # the analytics is only for the Inspector Jefe
        self.inspector.save()
        contenido = self.client.get('/api/analytics/export/csv/').content.decode('utf-8')
        filas = list(csv.DictReader(io.StringIO(contenido)))
        self.assertEqual(filas[0]['Institución'], 'Club Deportivo Arica')
        self.assertEqual(filas[0]['Monto Solicitado'], '50000')

    def test_schema_version_no_lo_fija_el_cliente(self):
        import json
        self.client.force_authenticate(self.vecino)
        response = self.client.post('/api/subvencion/form2b/', {
            'concurso': self.concurso.id, 'estado': estados.BORRADOR, 'schema_version': 9,
            'paso1_data': json.dumps({'titulo': 'X'}),
        })
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['schema_version'], 1)


class MigracionColumnasYEsquemaTestCase(TransactionTestCase):
    """subvencion 0011 fills the promoted columns and reports (doesn't touch) JSON that breaks the schema."""

    def _migrar(self, destino):
        from django.db import connection
        from django.db.migrations.executor import MigrationExecutor
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(destino)
        return executor.loader.project_state(destino + executor.loader.graph.leaf_nodes('users')).apps

    def tearDown(self):
        from django.core.management import call_command
        call_command('migrate', verbosity=0)

    def test_rellena_y_reporta(self):
        from io import StringIO
        from contextlib import redirect_stdout
        antes = [('subvencion', '0010_schema_version'), ('backend', '0015_columnas_promovidas')]
        apps = self._migrar(antes)
        User_ = apps.get_model('users', 'CustomUser')
        Concurso_ = apps.get_model('backend', 'Concurso')
        Postulacion_ = apps.get_model('backend', 'Postulacion')
        Form2A_ = apps.get_model('subvencion', 'Form2ASubmission')
        Form2B_ = apps.get_model('subvencion', 'Form2BSubmission')
        concurso = Concurso_.objects.create(nombre='C', descripcion='d')
        user = User_.objects.create(username='u', email='u@example.com')
        p = Postulacion_.objects.create(usuario=user, concurso=concurso)
        Form2A_.objects.create(postulacion=p, paso1_data={'institucion': 'Junta', 'rut': '76.354.771-K',
                                                          'monto_solicitado': 5},  # legacy dummy key
                               paso4_data={'monto_total': '1.000.000'})
        Form2B_.objects.create(postulacion=p, paso1_data={'titulo': 'Proyecto'})

        salida = StringIO()
        with redirect_stdout(salida):
            apps = self._migrar([('subvencion', '0011_rellenar_columnas_y_validar_esquema')])
        p = apps.get_model('backend', 'Postulacion').objects.get(pk=p.pk)
        self.assertEqual((p.nombre_institucion, p.rut_institucion, p.monto_solicitado, p.titulo_proyecto),
                         ('Junta', '76354771-K', 1000000, 'Proyecto'))
        self.assertIn('Form2ASubmission: 1 formularios, 1 no cumplen el esquema v1', salida.getvalue())
        self.assertIn('monto_solicitado', salida.getvalue())
        self.assertIn('Form2BSubmission: 1 formularios, 0 no cumplen', salida.getvalue())
        form = apps.get_model('subvencion', 'Form2ASubmission').objects.get(postulacion_id=p.pk)
        self.assertEqual(form.paso1_data['monto_solicitado'], 5)  # reported, not modified
        self.assertEqual(form.schema_version, 1)


class DatosDeEjemploTestCase(TestCase):
    def test_los_scripts_de_datos_generan_json_valido(self):
        """seed_test_data / generate_dummy_data build their forms with subvencion.datos_ejemplo."""
        from subvencion import datos_ejemplo, esquemas
        self.assertEqual(esquemas.errores_formulario('form2a', datos_ejemplo.form2a('Club Deportivo', 1500000), completo=True), {})
        self.assertEqual(esquemas.errores_formulario('form2b', datos_ejemplo.form2b('Proyecto', 1500000), completo=True), {})


class IntegridadBaseDeDatosTestCase(TestCase):
    """The database itself rejects postulaciones whose fields contradict their state."""

    def setUp(self):
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.concurso = Concurso.objects.create(nombre='C', descripcion='d', estado='activo')

    def _viola(self, nombre_restriccion, **campos):
        from django.db import IntegrityError, transaction
        p = Postulacion.objects.create(usuario=self.vecino, concurso=self.concurso)
        with self.assertRaisesMessage(IntegrityError, nombre_restriccion), transaction.atomic():
            Postulacion.objects.filter(pk=p.pk).update(**campos)
        p.delete()

    def test_cada_restriccion(self):
        # After the rows' creation, so each case breaks exactly one constraint (PostgreSQL
        # and SQLite may report a different one first when a row breaks several)
        ahora = timezone.now() + timezone.timedelta(hours=1)
        enviada = dict(fecha_envio=ahora, codigo_folio='PO2611900')
        self._viola('postulacion_fecha_envio_segun_estado', estado=estados.BORRADOR, fecha_envio=ahora)
        self._viola('postulacion_fecha_envio_segun_estado', estado=estados.ENVIADA, codigo_folio='PO2611901')
        self._viola('postulacion_subsanacion_con_fecha', estado=estados.REQUIERE_SUBSANACION, **enviada)
        self._viola('postulacion_dictamen_con_evaluador', estado=estados.ADMISIBLE, fecha_evaluacion=ahora, **enviada)
        self._viola('postulacion_enviada_con_folio', estado=estados.EN_REVISION, fecha_envio=ahora)
        self._viola('postulacion_envio_despues_de_creacion', estado=estados.ENVIADA, codigo_folio='PO2611902',
                    fecha_envio=ahora - timezone.timedelta(days=30))

    def test_anulada_desde_borrador_no_exige_envio(self):
        p = Postulacion.objects.create(usuario=self.vecino, concurso=self.concurso)
        Postulacion.objects.filter(pk=p.pk).update(estado=estados.ANULADA)  # no fecha_envio / folio: allowed

    def test_concurso_cierre_antes_de_apertura(self):
        from django.db import IntegrityError
        with self.assertRaisesMessage(IntegrityError, 'concurso_cierre_despues_de_apertura'):
            Concurso.objects.create(nombre='X', descripcion='d', fecha_apertura=timezone.now(),
                                    fecha_cierre=timezone.now() - timezone.timedelta(days=1))


class AnulacionYBorradoTestCase(TestCase):
    """Anulada: final, Inspector-Jefe only, reason required. Only empty drafts can be deleted."""

    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()
        self.vecino = User.objects.create_user(username='vecino', email='v@example.com', password='x', rut='1')
        self.inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        self.inspector.is_inspector = True
        self.inspector.save()
        self.jefe = User.objects.create_user(username='jefe', email='j@example.com', password='x', rut='4')
        self.jefe.is_inspector = True
        self.jefe.can_create_admins = True
        self.jefe.save()
        self.concurso = Concurso.objects.create(
            nombre='C', descripcion='d', estado='activo',
            fecha_apertura=timezone.now() - timezone.timedelta(days=1),
            fecha_cierre=timezone.now() + timezone.timedelta(days=10),
        )

    def _anular(self, postulacion, usuario, motivo='Duplicada'):
        self.client.force_authenticate(usuario)
        return self.client.post(f'/api/postulaciones/{postulacion.id}/anular/', {'motivo': motivo}, format='json')

    def test_jefe_anula_con_motivo_y_queda_en_el_historial(self):
        from django.core import mail
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.ENVIADA)
        with self.captureOnCommitCallbacks(execute=True):
            response = self._anular(p, self.jefe, motivo='Postulación duplicada')
        self.assertEqual(response.status_code, 200, response.content)
        p.refresh_from_db()
        self.assertEqual(p.estado, estados.ANULADA)
        fila = p.historial.last()
        self.assertEqual((fila.estado_nuevo, fila.usuario, fila.motivo), (estados.ANULADA, self.jefe, 'Postulación duplicada'))
        self.assertIn('anulada', mail.outbox[-1].subject)
        # Final: nothing else is possible
        self.assertEqual(self._anular(p, self.jefe).status_code, 409)

    def test_reglas_de_anulacion(self):
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.ENVIADA)
        self.assertEqual(self._anular(p, self.inspector).status_code, 403)   # not a jefe
        self.assertEqual(self._anular(p, self.jefe, motivo='  ').status_code, 400)  # reason required
        p.refresh_from_db()
        self.assertEqual(p.estado, estados.ENVIADA)
        for estado in (estados.EN_REVISION, estados.ADMISIBLE, estados.NO_ADMISIBLE):
            otro = User.objects.create_user(username=estado, email=f'{estado}@example.com', password='x')
            q, _, _ = crear_postulacion(otro, self.concurso, estado=estado)
            self.assertEqual(self._anular(q, self.jefe).status_code, 409, estado)

    def test_anular_un_borrador_sin_enviar(self):
        p, _, _ = crear_postulacion(self.vecino, self.concurso)
        self.assertEqual(self._anular(p, self.jefe).status_code, 200)
        p.refresh_from_db()
        self.assertEqual(p.estado, estados.ANULADA)
        self.assertIsNone(p.fecha_envio)

    def test_borrado_fisico(self):
        from django.db.models import ProtectedError
        from backend.models import BorradoNoPermitido
        enviada, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.ENVIADA)
        with self.assertRaises(BorradoNoPermitido):
            enviada.delete()
        with self.assertRaises(BorradoNoPermitido):
            Postulacion.objects.filter(pk=enviada.pk).delete()  # bulk delete follows the same rule
        with self.assertRaises(ProtectedError):
            self.concurso.delete()  # PROTECT: a concurso with postulaciones stays
        self.assertTrue(Postulacion.objects.filter(pk=enviada.pk).exists())

        otro = User.objects.create_user(username='otro', email='o@example.com', password='x')
        con_datos, _, _ = crear_postulacion(otro, self.concurso, form2a={'paso1_data': {'institucion': 'X'}})
        with self.assertRaises(BorradoNoPermitido):
            con_datos.delete()

        tercero = User.objects.create_user(username='tercero', email='t@example.com', password='x')
        vacio, _ = Postulacion.iniciar(tercero, self.concurso)  # has a history row
        from subvencion.models import Form2ASubmission
        Form2ASubmission.objects.create(postulacion=vacio)  # started but empty form
        vacio.delete()
        self.assertFalse(Postulacion.objects.filter(pk=vacio.pk).exists())

    def test_vencimiento_conserva_al_revisor_o_usa_sistema(self):
        from io import StringIO
        from django.core.management import call_command
        from backend.maquina_estados import SISTEMA_EMAIL
        p, _, _ = crear_postulacion(self.vecino, self.concurso, estado=estados.REQUIERE_SUBSANACION)
        hace = timezone.now() - timezone.timedelta(days=16)
        Postulacion.objects.filter(pk=p.pk).update(fecha_subsanacion=hace, evaluado_por=self.inspector)
        otro = User.objects.create_user(username='otro', email='o@example.com', password='x')
        q, _, _ = crear_postulacion(otro, self.concurso, estado=estados.REQUIERE_SUBSANACION)
        Postulacion.objects.filter(pk=q.pk).update(fecha_subsanacion=hace)
        call_command('expire_subsanaciones', stdout=StringIO())
        p.refresh_from_db()
        q.refresh_from_db()
        self.assertEqual((p.estado, p.evaluado_por), (estados.NO_ADMISIBLE, self.inspector))
        self.assertEqual(q.estado, estados.NO_ADMISIBLE)
        self.assertEqual(q.evaluado_por.email, SISTEMA_EMAIL)
        self.assertFalse(q.evaluado_por.is_active)


class MigracionBackendTestCase(TransactionTestCase):
    """Base: moves the backend app to a migration and leaves the database migrated afterwards."""

    def _migrar(self, destino):
        from django.db import connection
        from django.db.migrations.executor import MigrationExecutor
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(destino)
        return executor.loader.project_state(destino + executor.loader.graph.leaf_nodes('users')).apps

    def tearDown(self):
        from django.core.management import call_command
        call_command('migrate', verbosity=0)


class MigracionReparacionIntegridadTestCase(MigracionBackendTestCase):
    """backend 0016 repairs incoherent rows so 0017 can add the constraints, and reports them."""

    def test_repara_y_reporta(self):
        from io import StringIO
        from contextlib import redirect_stdout
        apps = self._migrar([('backend', '0015_columnas_promovidas')])
        User_ = apps.get_model('users', 'CustomUser')
        Concurso_ = apps.get_model('backend', 'Concurso')
        Postulacion_ = apps.get_model('backend', 'Postulacion')
        concurso = Concurso_.objects.create(nombre='C', descripcion='d', tipo='ordinario')
        hace = timezone.now() - timezone.timedelta(days=40)
        casos = {}
        for nombre, estado, extra in [
            ('admisible_sin_nada', 'admisible', {'fecha_envio': hace}),
            # fecha_envio clearly after the row's creation, so only the missing fecha_subsanacion is repaired
            ('subsanacion_sin_fecha', 'requiere_subsanacion', {'fecha_envio': timezone.now() + timezone.timedelta(hours=1)}),
            ('enviada_sin_fecha_envio', 'enviada', {}),
        ]:
            user = User_.objects.create(username=nombre, email=f'{nombre}@example.com')
            casos[nombre] = Postulacion_.objects.create(usuario=user, concurso=concurso, estado=estado, **extra).pk

        salida = StringIO()
        with redirect_stdout(salida):
            apps = self._migrar([('backend', '0017_integridad_anulacion_indices')])
        texto = salida.getvalue()
        for motivo in ('fecha de envío anterior a la creación: 1', 'dictamen sin evaluador (asignado a "Sistema"): 1',
                       'subsanación sin fecha: 1', 'enviada sin fecha de envío: 1', 'enviada sin folio (folio asignado): 3'):
            self.assertIn(motivo, texto)
        Postulacion_ = apps.get_model('backend', 'Postulacion')
        admisible = Postulacion_.objects.get(pk=casos['admisible_sin_nada'])
        self.assertEqual(admisible.evaluado_por.email, 'sistema@sistema.invalid')
        self.assertTrue(admisible.codigo_folio.startswith('PO'))
        self.assertLessEqual(admisible.fecha_creacion, admisible.fecha_envio)
        self.assertEqual(Postulacion_.objects.filter(codigo_folio__isnull=True).count(), 0)



class MigracionHorarioConcursoTestCase(MigracionBackendTestCase):
    """backend 0018: dates saved at midnight UTC by the old form become start / end of the local day."""

    def test_mueve_solo_las_medianoches_utc_y_se_revierte(self):
        from datetime import datetime, time, timezone as dt_tz
        from zoneinfo import ZoneInfo
        local = ZoneInfo('America/Santiago')
        apps = self._migrar([('backend', '0017_integridad_anulacion_indices')])
        Concurso_ = apps.get_model('backend', 'Concurso')
        del_formulario = Concurso_.objects.create(
            nombre='Formulario', descripcion='d', tipo='ordinario',
            fecha_apertura=datetime(2027, 3, 1, tzinfo=dt_tz.utc), fecha_cierre=datetime(2027, 4, 30, tzinfo=dt_tz.utc))
        de_un_script = Concurso_.objects.create(
            nombre='Script', descripcion='d', tipo='ordinario',
            fecha_apertura=datetime(2027, 3, 1, 15, 30, tzinfo=dt_tz.utc),
            fecha_cierre=datetime(2027, 4, 30, 15, 30, tzinfo=dt_tz.utc))

        apps = self._migrar([('backend', '0018_horario_fechas_concurso')])
        Concurso_ = apps.get_model('backend', 'Concurso')
        c = Concurso_.objects.get(pk=del_formulario.pk)
        self.assertEqual(c.fecha_apertura, datetime(2027, 3, 1, 0, 0, tzinfo=local))
        self.assertEqual(c.fecha_cierre, datetime(2027, 4, 30, 23, 59, 59, tzinfo=local))
        otro = Concurso_.objects.get(pk=de_un_script.pk)
        self.assertEqual((otro.fecha_apertura, otro.fecha_cierre), (de_un_script.fecha_apertura, de_un_script.fecha_cierre))

        apps = self._migrar([('backend', '0017_integridad_anulacion_indices')])
        c = apps.get_model('backend', 'Concurso').objects.get(pk=del_formulario.pk)
        self.assertEqual((c.fecha_apertura, c.fecha_cierre),
                         (datetime(2027, 3, 1, tzinfo=dt_tz.utc), datetime(2027, 4, 30, tzinfo=dt_tz.utc)))
        self.assertEqual(time(0, 0), c.fecha_cierre.astimezone(dt_tz.utc).time())


class ListadoDelPanelTestCase(TestCase):
    def test_ordenado_por_envio_mas_reciente_y_sin_borradores(self):
        from rest_framework.test import APIClient
        inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        inspector.is_inspector = True
        inspector.save()
        concurso = Concurso.objects.create(nombre='C', descripcion='d', estado='activo')
        ahora = timezone.now()
        ids = []
        for i, horas in enumerate([3, 1, 2]):
            u = User.objects.create_user(username=f'u{i}', email=f'u{i}@example.com', password='x')
            p, _, _ = crear_postulacion(u, concurso, estado=estados.ENVIADA,
                                        fecha_envio=ahora + timezone.timedelta(hours=horas))
            ids.append((horas, p.id))
        borrador = User.objects.create_user(username='b', email='b@example.com', password='x')
        crear_postulacion(borrador, concurso)
        client = APIClient()
        client.force_authenticate(inspector)
        data = client.get('/api/postulaciones/').data
        recibidos = [p['id'] for p in data.get('results', data)]
        self.assertEqual(recibidos, [pid for _, pid in sorted(ids, reverse=True)])

    def test_filtros_por_concurso_fechas_y_folio_con_conteo_por_estado(self):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        from rest_framework.test import APIClient
        santiago = ZoneInfo('America/Santiago')
        inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        inspector.is_inspector = True
        inspector.save()
        c1 = Concurso.objects.create(nombre='C1', descripcion='d', estado='activo')
        c2 = Concurso.objects.create(nombre='C2', descripcion='d', estado='activo')
        filas = [  # (concurso, estado, local submission time)
            (c1, estados.ENVIADA, datetime(2027, 3, 1, 0, 30, tzinfo=santiago)),     # first minutes of the day
            (c1, estados.ADMISIBLE, datetime(2027, 3, 5, 23, 50, tzinfo=santiago)),  # last minutes of the day
            (c1, estados.ENVIADA, datetime(2027, 3, 10, 12, 0, tzinfo=santiago)),
            (c2, estados.ENVIADA, datetime(2027, 3, 5, 12, 0, tzinfo=santiago)),
        ]
        ps = []
        for i, (concurso, estado, envio) in enumerate(filas):
            u = User.objects.create_user(username=f'u{i}', email=f'u{i}@example.com', password='x')
            ps.append(crear_postulacion(u, concurso, estado=estado, fecha_envio=envio)[0])
        client = APIClient()
        client.force_authenticate(inspector)

        def pedir(**params):
            data = client.get('/api/postulaciones/', params).data
            return sorted(p['id'] for p in data['results']), data['conteo_estados'], data['count']

        ids, conteo, total = pedir(concurso=c1.id)
        self.assertEqual((ids, total), (sorted(p.id for p in ps[:3]), 3))
        self.assertEqual(conteo, {estados.ENVIADA: 2, estados.ADMISIBLE: 1})
        # Inclusive local days, at both ends
        ids, _, _ = pedir(concurso=c1.id, fecha_desde='2027-03-01', fecha_hasta='2027-03-05')
        self.assertEqual(ids, sorted([ps[0].id, ps[1].id]))
        ids, _, _ = pedir(fecha_desde='2027-03-05', fecha_hasta='2027-03-05')
        self.assertEqual(ids, sorted([ps[1].id, ps[3].id]))
        # The estado filters the list but not the cards' totals
        ids, conteo, total = pedir(concurso=c1.id, estado=estados.ENVIADA)
        self.assertEqual((len(ids), total), (2, 2))
        self.assertEqual(conteo, {estados.ENVIADA: 2, estados.ADMISIBLE: 1})
        # Folio search goes to the server, also for the totals
        ids, conteo, _ = pedir(search=ps[2].codigo_folio)
        self.assertEqual((ids, conteo), ([ps[2].id], {estados.ENVIADA: 1}))
        # An invalid date is a clear 400, not a silent full list
        self.assertEqual(client.get('/api/postulaciones/', {'fecha_desde': '05-03-2027'}).status_code, 400)

    def test_paginado_en_el_servidor(self):
        from rest_framework.test import APIClient
        inspector = User.objects.create_user(username='insp', email='i@example.com', password='x', rut='3')
        inspector.is_inspector = True
        inspector.save()
        concurso = Concurso.objects.create(nombre='C', descripcion='d', estado='activo')
        for i in range(52):
            u = User.objects.create_user(username=f'u{i}', email=f'u{i}@example.com', password='x')
            crear_postulacion(u, concurso, estado=estados.ENVIADA, fecha_envio=timezone.now())
        client = APIClient()
        client.force_authenticate(inspector)
        primera = client.get('/api/postulaciones/').data
        segunda = client.get('/api/postulaciones/', {'page': 2}).data
        self.assertEqual((primera['count'], len(primera['results']), len(segunda['results'])), (52, 50, 2))
        self.assertIsNotNone(primera['next'])
        self.assertEqual(segunda['conteo_estados'], {estados.ENVIADA: 52})


class PerfilRevisorTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        from backend.models import HistorialEstado

        def cuenta(nombre, **kw):
            return User.objects.create_user(username=nombre, email=f'{nombre}@example.com', password='x',
                                            is_inspector=True, rut=nombre, **kw)
        self.jefe = cuenta('jefe', can_create_admins=True)
        self.revisor = cuenta('revisor', created_by=self.jefe, primer_nombre='Ana', primer_apellido='Soto')
        self.otro = cuenta('otro')
        concurso = Concurso.objects.create(nombre='Fondo X', descripcion='d', estado='activo')
        self.ahora = ahora = timezone.now()
        cambios = [  # (reviewer, from, to, minutes ago)
            (self.revisor, estados.ENVIADA, estados.EN_REVISION, 50),
            (self.revisor, estados.EN_REVISION, estados.REQUIERE_SUBSANACION, 40),
            (self.revisor, estados.EN_REVISION, estados.ADMISIBLE, 30),
            (self.revisor, estados.EN_REVISION, estados.NO_ADMISIBLE, 20),
            (self.otro, estados.EN_REVISION, estados.ADMISIBLE, 10),
        ]
        self.postulaciones = []
        for i, (quien, de, a, minutos) in enumerate(cambios):
            u = User.objects.create_user(username=f'u{i}', email=f'u{i}@example.com', password='x')
            p, _, _ = crear_postulacion(u, concurso, estado=estados.ENVIADA, fecha_envio=ahora)
            self.postulaciones.append(p)
            HistorialEstado.objects.create(postulacion=p, estado_anterior=de, estado_nuevo=a, usuario=quien,
                                           fecha=ahora - timezone.timedelta(minutes=minutos), motivo=f'm{i}')
        self.client = APIClient()
        self.url = f'/api/auth/inspectors/{self.revisor.id}/perfil/'

    def test_estadisticas_y_movimientos_del_revisor(self):
        self.client.force_authenticate(self.jefe)
        data = self.client.get(self.url).data
        self.assertEqual(data['cuenta']['nombre'], 'Ana Soto')
        self.assertEqual((data['cuenta']['rol'], data['cuenta']['creado_por']), ('Revisor', 'jefe@example.com'))
        e = data['estadisticas']
        self.assertEqual((e['revisiones_iniciadas'], e['subsanaciones_solicitadas'], e['admisibles'],
                          e['no_admisibles'], e['anuladas'], e['total_movimientos'], e['postulaciones_atendidas']),
                         (1, 1, 1, 1, 0, 4, 4))
        movimientos = data['movimientos']
        # Only this reviewer's changes, the most recent first
        self.assertEqual(movimientos['count'], 4)
        self.assertEqual([m['motivo'] for m in movimientos['results']], ['m3', 'm2', 'm1', 'm0'])
        self.assertEqual(movimientos['results'][0]['folio'], self.postulaciones[3].codigo_folio)
        self.assertEqual(movimientos['results'][0]['estado_nuevo_label'], 'No admisible')

    def test_postulaciones_revisadas_con_filtro_por_decision(self):
        url = f'/api/auth/inspectors/{self.revisor.id}/postulaciones/'
        self.client.force_authenticate(self.jefe)
        todas = self.client.get(url).data
        # The 4 postulaciones this reviewer worked on (not the other reviewer's), the most recent first
        self.assertEqual(todas['count'], 4)
        self.assertEqual([f['postulacion_id'] for f in todas['results']], [p.id for p in self.postulaciones[3::-1]])
        self.assertEqual((todas['results'][0]['accion_label'], todas['results'][0]['motivo']), ('No admisible', 'm3'))
        admisibles = self.client.get(url, {'decision': 'admisible'}).data
        self.assertEqual([f['postulacion_id'] for f in admisibles['results']], [self.postulaciones[2].id])
        self.assertEqual(admisibles['results'][0]['estado_actual_label'], 'Enviada')
        self.assertEqual(self.client.get(url, {'decision': 'anulada'}).data['count'], 0)
        self.assertEqual(self.client.get(url, {'decision': 'otra'}).status_code, 400)
        self.client.force_authenticate(self.otro)
        self.assertEqual(self.client.get(url).status_code, 403)

    def test_filtros_del_perfil(self):
        from backend.models import HistorialEstado
        url = f'/api/auth/inspectors/{self.revisor.id}/postulaciones/'
        self.client.force_authenticate(self.jefe)
        objetivo = self.postulaciones[2]
        folio = objetivo.codigo_folio
        self.assertEqual([f['postulacion_id'] for f in self.client.get(url, {'folio': folio[-4:]}).data['results']],
                         [objetivo.id])
        self.assertEqual(self.client.get(self.url, {'folio': folio}).data['movimientos']['count'], 1)
        self.assertEqual(self.client.get(url, {'postulante': 'u2@example'}).data['count'], 1)
        # Dates and years: an old change (two years ago) is found by its year or its date
        viejo = timezone.now() - timezone.timedelta(days=730)
        HistorialEstado.objects.filter(postulacion=self.postulaciones[0], usuario=self.revisor).update(fecha=viejo)
        self.assertEqual([f['postulacion_id'] for f in self.client.get(url, {'anio': viejo.year}).data['results']],
                         [self.postulaciones[0].id])
        dia = timezone.localdate(viejo).isoformat()
        self.assertEqual(self.client.get(url, {'fecha_desde': dia, 'fecha_hasta': dia}).data['count'], 1)
        # From the day of the oldest of the other three changes (40 minutes before setUp): just
        # after midnight that day is yesterday, and "today" would leave some of them out
        desde = timezone.localdate(self.ahora - timezone.timedelta(minutes=40)).isoformat()
        self.assertEqual(self.client.get(url, {'fecha_desde': desde}).data['count'], 3)
        otro_concurso = Concurso.objects.create(nombre='Otro', descripcion='d', estado='activo')
        self.assertEqual(self.client.get(url, {'concurso': otro_concurso.id}).data['count'], 0)
        self.assertEqual(self.client.get(url, {'concurso': objetivo.concurso_id, 'decision': 'admisible'}).data['count'], 1)
        self.assertEqual(self.client.get(url, {'fecha_desde': '01-01-2025'}).status_code, 400)
        opciones = self.client.get(self.url).data['opciones_filtro']
        self.assertEqual(opciones['concursos'], [{'id': objetivo.concurso_id, 'nombre': 'Fondo X'}])
        self.assertEqual(opciones['anios'], sorted({timezone.now().year, viejo.year}, reverse=True))

    def test_tiempos_de_revision_del_revisor(self):
        from backend.models import HistorialEstado
        # The instant of setUp, not a new now(): creating its users takes seconds (password
        # hashing), and on a busy machine that gap broke the expected times
        ahora = self.ahora
        p = self.postulaciones[2]  # decided admisible 30 minutes ago: started 40 minutes before
        HistorialEstado.objects.create(postulacion=p, estado_anterior=estados.ENVIADA, estado_nuevo=estados.EN_REVISION,
                                       usuario=self.revisor, fecha=ahora - timezone.timedelta(minutes=70))
        # ...and no admisible 20 minutes ago, started 10 minutes before (the last and the fastest)
        HistorialEstado.objects.create(postulacion=self.postulaciones[3], estado_anterior=estados.ENVIADA,
                                       estado_nuevo=estados.EN_REVISION, usuario=self.revisor,
                                       fecha=ahora - timezone.timedelta(minutes=30))
        self.client.force_authenticate(self.jefe)
        tiempos = self.client.get(self.url).data['tiempos']
        self.assertEqual(tiempos['revisiones_medidas'], 2)
        for clave, esperado in (('promedio_segundos', 1500), ('ultima_segundos', 600), ('mejor_segundos', 600)):
            self.assertAlmostEqual(tiempos[clave], esperado, delta=1)
        self.assertIsNone(tiempos['promedio_ultimas_5_segundos'])  # needs more than 5 to compare
        fila = next(f for f in self.client.get(f'/api/auth/inspectors/{self.revisor.id}/postulaciones/').data['results']
                    if f['postulacion_id'] == p.id)
        self.assertAlmostEqual(fila['tiempo_revision_segundos'], 2400, delta=1)

    def test_un_revisor_deshabilitado_conserva_su_historial(self):
        self.revisor.is_active = False
        self.revisor.save()
        self.client.force_authenticate(self.jefe)
        data = self.client.get(self.url).data
        self.assertFalse(data['cuenta']['is_active'])
        self.assertEqual(data['estadisticas']['total_movimientos'], 4)

    def test_permisos(self):
        self.client.force_authenticate(self.otro)  # a reviewer doesn't see other profiles
        self.assertEqual(self.client.get(self.url).status_code, 403)
        postulante = User.objects.get(username='u0')
        self.client.force_authenticate(postulante)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        # The superadmin sees it; an applicant's account is not a reviewer profile
        superadmin = User.objects.create_user(username='s', email='s@example.com', password='x', rut='9',
                                              is_superuser=True)
        self.client.force_authenticate(superadmin)
        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.assertEqual(self.client.get(f'/api/auth/inspectors/{postulante.id}/perfil/').status_code, 404)


class GestionPostulantesTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        from backend.models import HistorialEstado
        self.jefe = User.objects.create_user(username='jefe', email='jefe@example.com', password='x', rut='1',
                                             is_inspector=True, can_create_admins=True)
        self.revisor = User.objects.create_user(username='rev', email='rev@example.com', password='x', rut='2',
                                                is_inspector=True, primer_nombre='Rita', primer_apellido='Rojas')
        self.ana = User.objects.create_user(username='ana', email='ana@example.com', password='x',
                                            rut_completo='11.111.111-1', primer_nombre='Ana', primer_apellido='Soto')
        self.club = User.objects.create_user(username='club', email='club@example.com', password='x',
                                             rut_completo='76.000.000-0', person_type='juridica',
                                             razon_social='Club Deportivo Norte', primer_nombre='Luis')
        c1 = Concurso.objects.create(nombre='Fondo 1', descripcion='d', estado='activo')
        c2 = Concurso.objects.create(nombre='Fondo 2', descripcion='d', estado='activo')
        ahora = timezone.now()
        self.subsanada, _, _ = crear_postulacion(self.ana, c1, estado=estados.REQUIERE_SUBSANACION,
                                                 fecha_envio=ahora, fecha_subsanacion=ahora)
        HistorialEstado.objects.create(postulacion=self.subsanada, estado_anterior=estados.EN_REVISION,
                                       estado_nuevo=estados.REQUIERE_SUBSANACION, usuario=self.revisor,
                                       motivo='Corregir RUT', fecha=ahora)
        crear_postulacion(self.ana, c2)  # a draft
        self.client = APIClient()

    def test_lista_con_busqueda_y_solo_postulantes(self):
        self.client.force_authenticate(self.jefe)
        data = self.client.get('/api/postulantes/').data
        self.assertEqual(data['count'], 2)  # reviewers and the Jefe are not applicants
        filas = {f['email']: f for f in data['results']}
        self.assertEqual((filas['ana@example.com']['total_postulaciones'], filas['ana@example.com']['enviadas']), (2, 1))
        self.assertEqual(filas['club@example.com']['nombre'], 'Club Deportivo Norte')
        for busqueda, esperado in (('club norte', ['club@example.com']), ('11.111', ['ana@example.com']),
                                   ('ANA@', ['ana@example.com']), ('rojas', [])):
            with self.subTest(busqueda=busqueda):
                data = self.client.get('/api/postulantes/', {'search': busqueda}).data
                self.assertEqual([f['email'] for f in data['results']], esperado)

    def test_ficha_con_postulaciones_subsanaciones_e_historial(self):
        self.client.force_authenticate(self.jefe)
        data = self.client.get(f'/api/postulantes/{self.ana.id}/').data
        self.assertEqual((data['datos']['nombre'], data['datos']['identificacion']), ('Ana Soto', '11.111.111-1'))
        self.assertEqual((data['resumen']['total'], data['resumen']['en_subsanacion']), (2, 1))
        p = next(x for x in data['postulaciones'] if x['id'] == self.subsanada.id)
        self.assertEqual((p['subsanaciones'], p['concurso'], p['estado_label']), (1, 'Fondo 1', 'Requiere subsanación'))
        self.assertIsNotNone(p['fecha_limite_subsanacion'])
        self.assertEqual(p['historial'][0]['motivo'], 'Corregir RUT')
        self.assertEqual(p['historial'][0]['usuario_nombre'], 'Rita Rojas')

    def test_permisos(self):
        for quien in (self.revisor, self.ana):
            self.client.force_authenticate(quien)
            self.assertEqual(self.client.get('/api/postulantes/').status_code, 403)
            self.assertEqual(self.client.get(f'/api/postulantes/{self.ana.id}/').status_code, 403)
        # A reviewer's account has no applicant file
        self.client.force_authenticate(self.jefe)
        self.assertEqual(self.client.get(f'/api/postulantes/{self.revisor.id}/').status_code, 404)
        superadmin = User.objects.create_user(username='s', email='s@example.com', password='x', rut='9',
                                              is_superuser=True)
        self.client.force_authenticate(superadmin)
        self.assertEqual(self.client.get('/api/postulantes/').status_code, 200)


class AnaliticaPorPersonaTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        from backend.models import HistorialEstado
        self.client = APIClient()
        self.jefe = User.objects.create_user(username='jefe', email='jefe@example.com', password='x', rut='1',
                                             is_inspector=True, can_create_admins=True)
        self.rita = User.objects.create_user(username='rita', email='rita@example.com', password='x', rut='2',
                                             is_inspector=True, primer_nombre='Rita', primer_apellido='Rojas')
        self.raul = User.objects.create_user(username='raul', email='raul@example.com', password='x', rut='3',
                                             is_inspector=True, primer_nombre='Raúl', primer_apellido='Ríos',
                                             is_active=False)  # disabled: still counted
        self.ana = User.objects.create_user(username='ana', email='ana@example.com', password='x',
                                            primer_nombre='Ana', primer_apellido='Soto')
        self.beto = User.objects.create_user(username='beto', email='beto@example.com', password='x',
                                             primer_nombre='Beto', primer_apellido='Paz')
        concursos = [Concurso.objects.create(nombre=f'C{i}', descripcion='d', estado='activo') for i in range(3)]
        t0 = timezone.now() - timezone.timedelta(days=5)

        def historia(p, *pasos):  # (from, to, who, hours after t0)
            for de, a, quien, horas in pasos:
                HistorialEstado.objects.create(postulacion=p, estado_anterior=de, estado_nuevo=a, usuario=quien,
                                               fecha=t0 + timezone.timedelta(hours=horas))

        E, R, S, A, N = estados.ENVIADA, estados.EN_REVISION, estados.REQUIERE_SUBSANACION, estados.ADMISIBLE, \
            estados.NO_ADMISIBLE
        # Ana: 2 admisibles (one after a subsanación) and 1 no admisible
        p1 = crear_postulacion(self.ana, concursos[0], estado=A, fecha_envio=t0)[0]
        historia(p1, (E, R, self.rita, 0), (R, S, self.rita, 2), (S, E, self.ana, 10), (E, R, self.rita, 20),
                 (R, A, self.rita, 24))
        p2 = crear_postulacion(self.ana, concursos[1], estado=A, fecha_envio=t0)[0]
        historia(p2, (E, R, self.rita, 0), (R, A, self.rita, 6))
        p3 = crear_postulacion(self.ana, concursos[2], estado=N, fecha_envio=t0)[0]
        historia(p3, (E, R, self.raul, 0), (R, N, self.raul, 1))
        # Beto: 1 no admisible and a draft
        p4 = crear_postulacion(self.beto, concursos[0], estado=N, fecha_envio=t0)[0]
        historia(p4, (E, R, self.raul, 0), (R, N, self.raul, 3))
        crear_postulacion(self.beto, concursos[1])

    def test_ranking_de_postulantes(self):
        self.client.force_authenticate(self.jefe)
        data = self.client.get('/api/analytics/postulantes/').data
        self.assertEqual((data['resumen']['postulantes'], data['resumen']['postulantes_con_envios']), (2, 2))
        r = data['resumen']
        self.assertEqual((r['admisibles'], r['no_admisibles'], r['subsanaciones']), (2, 2, 1))
        d = data['destacados']
        self.assertEqual((d['mas_admisibles']['nombre'], d['mas_admisibles']['admisibles']), ('Ana Soto', 2))
        self.assertEqual(d['mas_subsanaciones']['nombre'], 'Ana Soto')
        r = data['rankings']
        self.assertEqual([f['nombre'] for f in r['mas_enviadas']], ['Ana Soto', 'Beto Paz'])
        self.assertEqual([(f['nombre'], f['admisibles']) for f in r['mas_admisibles']], [('Ana Soto', 2)])
        self.assertEqual([(f['nombre'], f['no_admisibles']) for f in r['mas_no_admisibles']],
                         [('Ana Soto', 1), ('Beto Paz', 1)])
        self.assertEqual([(f['nombre'], f['subsanaciones']) for f in r['mas_subsanaciones']], [('Ana Soto', 1)])
        beto = next(f for f in data['postulantes'] if f['nombre'] == 'Beto Paz')
        self.assertEqual((beto['total'], beto['enviadas'], beto['no_admisibles']), (2, 1, 1))
        # The table puts the most admisibles first
        self.assertEqual([f['nombre'] for f in data['postulantes']], ['Ana Soto', 'Beto Paz'])
        # The filters apply: only concurso C0
        concurso = Concurso.objects.get(nombre='C0')
        data = self.client.get('/api/analytics/postulantes/', {'concurso': concurso.id}).data
        self.assertEqual(sorted((f['nombre'], f['enviadas']) for f in data['postulantes']),
                         [('Ana Soto', 1), ('Beto Paz', 1)])

    def test_ranking_y_tiempos_de_revisores(self):
        self.client.force_authenticate(self.jefe)
        data = self.client.get('/api/analytics/revisores/').data
        filas = {f['nombre']: f for f in data['revisores']}
        rita, raul = filas['Rita Rojas'], filas['Raúl Ríos']
        self.assertEqual((rita['admisibles'], rita['no_admisibles'], rita['subsanaciones'], rita['revisiones_iniciadas']),
                         (2, 0, 1, 3))
        self.assertEqual((raul['no_admisibles'], raul['tasa_rechazo'], raul['is_active']), (2, 100.0, False))
        # Rita: 2 h (subsanación), 4 h (from the second review to admisible), 6 h -> average 4, median 4
        self.assertEqual((rita['horas_promedio'], rita['horas_mediana'], rita['decisiones_medidas']), (4.0, 4.0, 3))
        self.assertEqual(raul['horas_promedio'], 2.0)  # 1 h and 3 h
        d = data['destacados']
        self.assertEqual((d['mas_admite']['nombre'], d['mas_rechaza']['nombre'], d['mas_rapido']['nombre']),
                         ('Rita Rojas', 'Raúl Ríos', 'Raúl Ríos'))
        self.assertEqual(data['resumen']['decisiones'], 4)

    def test_tiempo_promedio_del_tablero_desde_que_se_abre_hasta_la_decision(self):
        self.client.force_authenticate(self.jefe)
        data = self.client.get('/api/analytics/dashboard/').data
        # Every decision counts (subsanación too): 2 h, 4 h, 6 h (Rita), 1 h, 3 h (Raúl) -> 3,2 h
        self.assertEqual((data['promedio_revision_horas'], data['revisiones_medidas']), (3.2, 5))
        # Same filters as the rest of the dashboard: only concurso C0 -> 2 h, 4 h and 3 h
        concurso = Concurso.objects.get(nombre='C0')
        data = self.client.get('/api/analytics/dashboard/', {'concurso': concurso.id}).data
        self.assertEqual((data['promedio_revision_horas'], data['revisiones_medidas']), (3.0, 3))

    def test_solo_inspector_jefe_y_superadmin(self):
        rutas = ['/api/analytics/postulantes/', '/api/analytics/revisores/', '/api/analytics/dashboard/',
                 '/api/analytics/export/csv/']
        for quien in (self.rita, self.ana):
            self.client.force_authenticate(quien)
            for ruta in rutas:
                with self.subTest(quien=quien.username, ruta=ruta):
                    self.assertEqual(self.client.get(ruta).status_code, 403)
        superadmin = User.objects.create_user(username='s', email='s@example.com', password='x', rut='9',
                                              is_superuser=True)
        for quien in (self.jefe, superadmin):
            self.client.force_authenticate(quien)
            for ruta in rutas:
                with self.subTest(quien=quien.username, ruta=ruta):
                    self.assertEqual(self.client.get(ruta).status_code, 200)


class ArchivoConcursosTestCase(TestCase):
    def setUp(self):
        from datetime import datetime
        from rest_framework.test import APIClient
        self.client = APIClient()
        self.jefe = User.objects.create_user(username='jefe', email='jefe@example.com', password='x', rut='1',
                                             is_inspector=True, can_create_admins=True)
        self.revisor = User.objects.create_user(username='rev', email='rev@example.com', password='x', rut='2',
                                                is_inspector=True)
        self.ana = User.objects.create_user(username='ana', email='ana@example.com', password='x')
        self.beto = User.objects.create_user(username='beto', email='beto@example.com', password='x')
        self.carla = User.objects.create_user(username='carla', email='carla@example.com', password='x')
        apertura = timezone.make_aware(datetime(2025, 3, 1, 9, 0))
        self.c2025 = Concurso.objects.create(nombre='Fondo 2025', descripcion='d', estado='finalizado',
                                             fecha_apertura=apertura, fecha_cierre=apertura + timezone.timedelta(days=60))
        self.c2026 = Concurso.objects.create(nombre='Fondo 2026', descripcion='d', estado='activo')
        self.admisible = crear_postulacion(self.ana, self.c2025, estado=estados.ADMISIBLE)[0]
        self.pendiente = crear_postulacion(self.beto, self.c2025, estado=estados.EN_REVISION)[0]
        crear_postulacion(self.carla, self.c2025)  # a draft never sent: doesn't block
        self.vigente = crear_postulacion(self.ana, self.c2026, estado=estados.ENVIADA)[0]

    def _resolver_pendiente(self):
        Postulacion.objects.filter(pk=self.pendiente.pk).update(
            estado=estados.NO_ADMISIBLE, evaluado_por=self.revisor, fecha_evaluacion=timezone.now())

    def _archivar(self, concurso, quien=None):
        self.client.force_authenticate(quien or self.jefe)
        return self.client.post(f'/api/concursos/{concurso.id}/archivar/')

    def test_solo_se_archiva_un_concurso_terminado_y_con_todo_resuelto(self):
        r = self._archivar(self.c2026)
        self.assertEqual(r.status_code, 409)
        self.assertIn('finalizado o cancelado', r.data['error'])
        r = self._archivar(self.c2025)
        self.assertEqual(r.status_code, 409)
        self.assertIn('1 postulación sin resultado', r.data['error'])
        lista = {c['id']: c for c in self.client.get('/api/concursos/').data['results']}
        self.assertEqual(lista[self.c2025.id]['postulaciones_sin_resultado'], 1)
        self._resolver_pendiente()
        r = self._archivar(self.c2025)
        self.assertEqual(r.status_code, 200)
        self.c2025.refresh_from_db()
        self.assertTrue(self.c2025.archivado)
        self.assertEqual(self.c2025.archivado_por, self.jefe)
        self.assertIsNotNone(self.c2025.fecha_archivado)
        self.assertEqual((r.data['anio'], r.data['archivado']), (2025, True))
        self.assertEqual(self._archivar(self.c2025).status_code, 409)  # already archived

    def test_solo_el_jefe_archiva_y_desarchiva(self):
        self._resolver_pendiente()
        self.assertEqual(self._archivar(self.c2025, self.revisor).status_code, 403)
        self.assertEqual(self._archivar(self.c2025).status_code, 200)
        self.client.force_authenticate(self.revisor)
        self.assertEqual(self.client.post(f'/api/concursos/{self.c2025.id}/desarchivar/').status_code, 403)
        self.client.force_authenticate(self.jefe)
        r = self.client.post(f'/api/concursos/{self.c2025.id}/desarchivar/')
        self.assertEqual(r.status_code, 200)
        self.c2025.refresh_from_db()
        self.assertEqual((self.c2025.archivado, self.c2025.archivado_por, self.c2025.fecha_archivado),
                         (False, None, None))
        # Archiving can't be done by editing the concurso
        self.client.patch(f'/api/concursos/{self.c2026.id}/', {'archivado': True}, format='json')
        self.c2026.refresh_from_db()
        self.assertFalse(self.c2026.archivado)

    def test_bandeja_principal_y_archivo_por_anio(self):
        self._resolver_pendiente()
        self._archivar(self.c2025)
        self.client.force_authenticate(self.revisor)
        ids = lambda r: {x['id'] for x in r.data['results']}
        self.assertEqual(ids(self.client.get('/api/concursos/', {'archivado': 'false'})), {self.c2026.id})
        self.assertEqual(ids(self.client.get('/api/concursos/', {'archivado': 'true'})), {self.c2025.id})
        self.assertEqual(ids(self.client.get('/api/postulaciones/', {'archivada': 'false'})), {self.vigente.id})
        archivo = self.client.get('/api/postulaciones/', {'archivada': 'true', 'anio': 2025})
        self.assertEqual(ids(archivo), {self.admisible.id, self.pendiente.id})
        self.assertEqual(archivo.data['conteo_estados'], {estados.ADMISIBLE: 1, estados.NO_ADMISIBLE: 1})
        self.assertEqual(ids(self.client.get('/api/postulaciones/', {'archivada': 'true', 'anio': 2024})), set())

    def test_el_postulante_ve_sus_postulaciones_archivadas(self):
        self._resolver_pendiente()
        self._archivar(self.c2025)
        self.client.force_authenticate(self.ana)
        mias = {x['id']: x for x in self.client.get('/api/postulaciones/').data['results']}
        self.assertEqual((mias[self.admisible.id]['concurso_archivado'], mias[self.admisible.id]['concurso_anio']),
                         (True, 2025))
        self.assertFalse(mias[self.vigente.id]['concurso_archivado'])
        # And can still open the archived concurso to read what was sent
        self.assertEqual(self.client.get(f'/api/concursos/{self.c2025.id}/').status_code, 200)

    def test_archivar_una_postulacion_con_resultado_final(self):
        lista = lambda **f: {x['id'] for x in self.client.get('/api/postulaciones/', f).data['results']}
        resuelta = crear_postulacion(self.beto, self.c2026, estado=estados.ADMISIBLE)[0]
        url = lambda p, accion='archivar': f'/api/postulaciones/{p.id}/{accion}/'
        self.client.force_authenticate(self.revisor)
        self.assertEqual(self.client.post(url(resuelta)).status_code, 403)
        self.client.force_authenticate(self.jefe)
        # Only a final result (admisible, no admisible, anulada) can be archived
        r = self.client.post(url(self.vigente))
        self.assertEqual(r.status_code, 409)
        self.assertIn('admisible, no admisible o anulada', r.data['error'])
        r = self.client.post(url(resuelta))
        self.assertEqual((r.status_code, r.data['archivada'], r.data['en_historial']), (200, True, True))
        # Out of the current ones, into the Historial (with its concurso's year)
        self.assertNotIn(resuelta.id, lista(archivada='false'))
        historial = self.client.get('/api/postulaciones/', {'archivada': 'true'}).data
        self.assertIn(resuelta.id, {x['id'] for x in historial['results']})
        self.assertIn(self.c2026.anio, historial['anios'])
        self.assertNotIn(resuelta.id, lista(archivada='true', concurso_archivado='true'))
        self.assertEqual(self.client.post(url(resuelta)).status_code, 409)  # already archived
        # The applicant sees it in their Historial too
        self.client.force_authenticate(self.beto)
        mias = {x['id']: x for x in self.client.get('/api/postulaciones/').data['results']}
        self.assertTrue(mias[resuelta.id]['en_historial'])
        # Back to the current ones
        self.client.force_authenticate(self.jefe)
        self.assertEqual(self.client.post(url(resuelta, 'desarchivar')).status_code, 200)
        self.assertIn(resuelta.id, lista(archivada='false'))

    def test_una_postulacion_archivada_con_su_concurso_se_desarchiva_con_el_concurso(self):
        self._resolver_pendiente()
        self._archivar(self.c2025)
        r = self.client.post(f'/api/postulaciones/{self.admisible.id}/desarchivar/')
        self.assertEqual(r.status_code, 409)
        self.assertIn('desarchive el concurso', r.data['error'])


class DemoVencerSubsanacionTestCase(TestCase):
    """Demo tool: only exists with DEMO_SIMULACIONES=True and only for the Inspector Jefe / superadmin."""

    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()
        self.jefe = User.objects.create_user(username='jefe', email='jefe@example.com', password='x', rut='1',
                                             is_inspector=True, can_create_admins=True)
        self.revisor = User.objects.create_user(username='rev', email='rev@example.com', password='x', rut='2',
                                                is_inspector=True)
        concurso = Concurso.objects.create(nombre='Fondo X', descripcion='d', estado='activo')
        vecino = User.objects.create_user(username='v', email='v@example.com', password='x')
        self.p = crear_postulacion(vecino, concurso, estado=estados.REQUIERE_SUBSANACION,
                                   fecha_subsanacion=timezone.now() - timezone.timedelta(days=2))[0]
        self.url = '/api/demo/vencer-subsanacion/'

    def test_simulacion_mantiene_el_historial_en_orden(self):
        from django.test import override_settings
        from backend.demo import retroceder_subsanacion
        ahora = timezone.now()
        HistorialEstado.objects.filter(postulacion=self.p).delete()
        Postulacion.objects.filter(pk=self.p.pk).update(fecha_creacion=ahora - timezone.timedelta(days=4),
                                                        fecha_envio=ahora - timezone.timedelta(days=3))
        for dias, anterior, nuevo in [(4, '', estados.BORRADOR), (3, estados.BORRADOR, estados.ENVIADA),
                                      (2.5, estados.ENVIADA, estados.EN_REVISION),
                                      (2, estados.EN_REVISION, estados.REQUIERE_SUBSANACION)]:
            HistorialEstado.objects.create(postulacion=self.p, estado_anterior=anterior, estado_nuevo=nuevo,
                                           fecha=ahora - timezone.timedelta(days=dias))
        self.p.refresh_from_db()
        retroceder_subsanacion(self.p)
        filas = list(self.p.historial.order_by('id'))
        self.assertEqual([h.fecha for h in filas], sorted(h.fecha for h in filas))
        self.p.refresh_from_db()
        self.assertLessEqual(self.p.fecha_limite_subsanacion, timezone.now())
        self.assertLessEqual(self.p.fecha_creacion, self.p.fecha_envio)
        with override_settings(DEMO_SIMULACIONES=True):
            self.client.force_authenticate(self.jefe)
            self.assertEqual(self.client.post(self.url).status_code, 200)
        filas = list(self.p.historial.order_by('id'))
        self.assertEqual([h.fecha for h in filas], sorted(h.fecha for h in filas))

    def test_apagado_no_existe(self):
        self.client.force_authenticate(self.jefe)
        self.assertEqual(self.client.post(self.url).status_code, 404)
        self.p.refresh_from_db()
        self.assertEqual(self.p.estado, estados.REQUIERE_SUBSANACION)

    def test_encendido_vence_la_subsanacion_con_el_proceso_automatico(self):
        from django.test import override_settings
        with override_settings(DEMO_SIMULACIONES=True):
            self.client.force_authenticate(self.revisor)
            self.assertEqual(self.client.post(self.url).status_code, 403)
            self.client.force_authenticate(self.jefe)
            r = self.client.post(self.url, {'folio': self.p.codigo_folio}, format='json')
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.data['estado'], 'No admisible')
            self.assertIn('plazo vencido', r.data['motivo'])
            self.assertIn('no un revisor', r.data['motivo'])
            # Nothing left to expire
            self.assertEqual(self.client.post(self.url).status_code, 404)
        self.p.refresh_from_db()
        self.assertEqual(self.p.estado, estados.NO_ADMISIBLE)
        self.assertEqual(self.p.historial.last().origen, estados.ORIGEN_SISTEMA_VENCIMIENTO)
