import re
import secrets
import time
from unittest import mock

from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from .models import CustomUser, RegistroCuentaPersonal


def clave_de_prueba():
    """A password made at run time that meets the policy: no password is written in the code."""
    return secrets.token_urlsafe(12) + 'aA1@'


class SesionesYRecuperacionTestCase(TestCase):
    def setUp(self):
        cache.clear()  # login throttling counts live in the cache
        self.client = APIClient()
        self.user = CustomUser.objects.create_user(
            username='123456785', email='vecino@example.com', password='Clave-Segura-2026',
        )

    def _login(self, password='Clave-Segura-2026'):
        return self.client.post('/api/auth/token/', {'username': '123456785', 'password': password}, format='json')

    def test_logout_revoca_el_refresh_token(self):
        tokens = self._login().data
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        self.assertEqual(self.client.post('/api/auth/logout/', {'refresh': tokens['refresh']}, format='json').status_code, 205)
        self.client.credentials()
        response = self.client.post('/api/auth/token/refresh/', {'refresh': tokens['refresh']}, format='json')
        self.assertEqual(response.status_code, 401)

    def test_refresh_rotado_no_se_puede_reusar(self):
        tokens = self._login().data
        first = self.client.post('/api/auth/token/refresh/', {'refresh': tokens['refresh']}, format='json')
        self.assertEqual(first.status_code, 200)
        self.assertIn('refresh', first.data)
        again = self.client.post('/api/auth/token/refresh/', {'refresh': tokens['refresh']}, format='json')
        self.assertEqual(again.status_code, 401)

    def test_cambio_de_contrasena_invalida_tokens_anteriores(self):
        tokens = self._login().data
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        response = self.client.post('/api/auth/user/change-password/', {
            'current_password': 'Clave-Segura-2026', 'new_password': 'Otra@Clave-2027', 'confirm_password': 'Otra@Clave-2027',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)

        self.assertEqual(self.client.get('/api/auth/user/me/').status_code, 401)  # old access token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        self.assertEqual(self.client.get('/api/auth/user/me/').status_code, 200)  # new one works

    def test_recuperacion_de_contrasena(self):
        response = self.client.post('/api/auth/password-reset/', {'email': 'VECINO@example.com'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        uid, token = re.search(r'/restablecer/([^/]+)/([^\s?]+)', mail.outbox[0].body).groups()

        response = self.client.post('/api/auth/password-reset/confirm/', {
            'uid': uid, 'token': token, 'new_password': 'Nueva@Clave-2027', 'confirm_password': 'Nueva@Clave-2027',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self._login('Nueva@Clave-2027').status_code, 200)

        # The link works only once
        response = self.client.post('/api/auth/password-reset/confirm/', {
            'uid': uid, 'token': token, 'new_password': 'Otra@Mas-2028', 'confirm_password': 'Otra@Mas-2028',
        }, format='json')
        self.assertEqual(response.status_code, 400)

    def test_restablecer_dice_si_la_cuenta_es_de_personal(self):
        """The page then links to the right login: /admin for staff, / for applicants."""
        for es_personal in (False, True):
            cache.clear()
            mail.outbox.clear()
            self.user.is_inspector = es_personal
            self.user.save()
            self.client.post('/api/auth/password-reset/', {'email': 'vecino@example.com'}, format='json')
            uid, token = re.search(r'/restablecer/([^/]+)/([^\s?]+)', mail.outbox[0].body).groups()
            self.assertEqual('?personal=1' in mail.outbox[0].body, es_personal)
            clave = clave_de_prueba()
            response = self.client.post('/api/auth/password-reset/confirm/', {
                'uid': uid, 'token': token, 'new_password': clave, 'confirm_password': clave}, format='json')
            self.assertEqual((response.status_code, response.data['es_personal']), (200, es_personal))

    def test_contrasenas_sin_complejidad_se_rechazan_en_todos_los_flujos(self):
        self.user.is_inspector = self.user.can_create_admins = True
        self.user.save()
        self.client.post('/api/auth/password-reset/', {'email': 'vecino@example.com'}, format='json')
        uid, token = re.search(r'/restablecer/([^/]+)/([^\s?]+)', mail.outbox[0].body).groups()

        def registrar(clave):
            return APIClient().post('/api/auth/register/', {
                'identification_type': 'rut', 'rut': '11111111', 'rut_verificador': '1', 'person_type': 'natural',
                'primer_nombre': 'Ana', 'primer_apellido': 'Soto', 'segundo_apellido': 'Rojas',
                'email': 'nueva@example.com', 'contraseña': clave, 'repetir_contraseña': clave,
            }, format='json')

        def crear_inspector(clave):
            return self.client.post('/api/auth/inspectors/create/', {
                'email': 'insp@example.com', 'password': clave, 'rut': '22222222', 'rut_verificador': '2',
                'primer_nombre': 'Ana', 'primer_apellido': 'Soto',
            }, format='json')

        def cambiar(clave):
            return self.client.post('/api/auth/user/change-password/', {
                'current_password': 'Clave-Segura-2026', 'new_password': clave, 'confirm_password': clave}, format='json')

        def restablecer(clave):
            return APIClient().post('/api/auth/password-reset/confirm/', {
                'uid': uid, 'token': token, 'new_password': clave, 'confirm_password': clave}, format='json')

        # (the last two invalidate the sessions or the link, so they go in this order)
        casos = ((registrar, 201), (crear_inspector, 201), (restablecer, 200))
        self.client.force_authenticate(self.user)
        for fn, _ in casos + ((cambiar, 200),):
            for debil in ('barco@lento27', 'BARCO@LENTO27', 'Barco@Lento', 'BarcoLento27', 'Bl@27'):
                cache.clear()  # these endpoints are rate limited
                with self.subTest(flujo=fn.__name__, clave=debil):
                    self.assertEqual(fn(debil).status_code, 400)
        for fn, codigo in casos:
            cache.clear()
            with self.subTest(flujo=fn.__name__):
                response = fn('Barco@Lento27')
                self.assertEqual(response.status_code, codigo, response.content)

    def test_un_solo_inspector_jefe_que_solo_crea_revisores(self):
        def cuenta(nombre, **kw):
            return CustomUser.objects.create_user(username=nombre, email=f'{nombre}@example.com', password='x',
                                                  is_inspector=True, **kw)
        jefe = cuenta('jefe', can_create_admins=True)
        jefe_anterior = cuenta('jefe2', can_create_admins=True, is_active=False)
        revisor = cuenta('revisor')
        superadmin = cuenta('super', can_create_admins=True, is_superuser=True)
        from subvencion.datos_ejemplo import _dv
        datos = {'password': clave_de_prueba(), 'primer_nombre': 'Ana', 'primer_apellido': 'Soto'}

        def crear(n, jefe=False):
            return self.client.post('/api/auth/inspectors/create/',
                                    {**datos, 'email': f'n{n}@example.com', 'rut': f'2222222{n}',
                                     'rut_verificador': _dv(f'2222222{n}'),
                                     'can_create_admins': jefe, 'is_superuser': True}, format='json')

        def alternar(u):
            return self.client.patch(f'/api/auth/inspectors/{u.id}/toggle-status/').status_code

        # A revisor manages nothing
        self.client.force_authenticate(revisor)
        self.assertEqual((crear(1).status_code, alternar(jefe)), (403, 403))

        # The Inspector Jefe creates and manages revisores only
        self.client.force_authenticate(jefe)
        self.assertEqual(crear(2).status_code, 201)
        nuevo = CustomUser.objects.get(email='n2@example.com')
        self.assertEqual((nuevo.is_inspector, nuevo.can_create_admins, nuevo.is_superuser), (True, False, False))
        respuesta = crear(3, jefe=True)
        self.assertEqual(respuesta.status_code, 403)
        self.assertIn('superadministrador', respuesta.data['error'])
        self.assertFalse(CustomUser.objects.filter(email='n3@example.com').exists())
        self.assertEqual([alternar(u) for u in (revisor, jefe_anterior, superadmin, jefe)], [200, 403, 403, 400])

        # The superadmin creates the Inspector Jefe only while there is no active one
        self.client.force_authenticate(superadmin)
        self.assertEqual(crear(4, jefe=True).status_code, 400)
        self.assertEqual(alternar(jefe), 200)                 # disables the current one
        self.assertEqual(crear(5, jefe=True).status_code, 201)
        nuevo_jefe = CustomUser.objects.get(email='n5@example.com')
        self.assertEqual((nuevo_jefe.can_create_admins, nuevo_jefe.is_superuser), (True, False))
        self.assertEqual(alternar(jefe), 400)                 # can't reactivate a second one
        self.assertEqual(alternar(nuevo_jefe), 200)
        self.assertEqual(alternar(jefe), 200)
        self.assertEqual(list(CustomUser.objects.filter(can_create_admins=True, is_superuser=False, is_active=True)), [jefe])

    def test_recuperacion_no_revela_correos_registrados(self):
        registrado = self.client.post('/api/auth/password-reset/', {'email': 'vecino@example.com'}, format='json')
        desconocido = self.client.post('/api/auth/password-reset/', {'email': 'nadie@example.com'}, format='json')
        self.assertEqual(registrado.status_code, desconocido.status_code)
        self.assertEqual(registrado.data, desconocido.data)
        self.assertEqual(len(mail.outbox), 1)

    def test_token_vencido_no_bloquea_los_endpoints_publicos(self):
        # The browser keeps sending an expired token: these endpoints must ignore it
        self.client.credentials(HTTP_AUTHORIZATION='Bearer token.vencido.invalido')
        respuestas = {
            'registro': self.client.post('/api/auth/register/', {}, format='json'),
            'acceso funcionarios': self.client.post('/api/auth/admin/login/', {'email': 'x@y.cl', 'password': 'x'}, format='json'),
            'recuperar': self.client.post('/api/auth/password-reset/', {'email': 'x@y.cl'}, format='json'),
            'restablecer': self.client.post('/api/auth/password-reset/confirm/', {}, format='json'),
        }
        for nombre, r in respuestas.items():
            with self.subTest(nombre):
                self.assertIn(r.status_code, (200, 400, 401))
                self.assertNotIn('token', str(r.data).lower())

    def test_login_limitado_por_intentos(self):
        # A different account each time: this is the per-IP limit, not the per-account lock
        respuestas = [self.client.post('/api/auth/token/', {'username': f'1000000{i:02d}', 'password': 'x'}, format='json')
                      for i in range(11)]
        self.assertEqual([r.status_code for r in respuestas[:10]], [401] * 10)
        self.assertEqual(respuestas[10].status_code, 429)
        # Spanish message: DRF's translation says "regulada (throttled)"
        self.assertRegex(str(respuestas[10].data['detail']),
                         r'^Demasiadas solicitudes\. Se puede volver a intentar en \d+ (segundos?|minutos?)\.$')

class BloqueoPorCuentaTestCase(TestCase):
    """After 5 failed logins with an account, it is locked 15 minutes, from any IP and even with the right password."""

    CLAVE = clave_de_prueba()

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        CustomUser.objects.create_user(username='123456785', email='vecino@example.com', password=self.CLAVE)
        CustomUser.objects.create_user(username='jefe@muni.cl', email='jefe@muni.cl', password=self.CLAVE,
                                       is_inspector=True, rut_completo='99999999K')
        self.ip = 0

    def _otra_ip(self):
        # Each attempt from another IP: the per-IP limit never kicks in
        self.ip += 1
        return {'HTTP_X_FORWARDED_FOR': f'10.0.0.{self.ip}'}

    def postulante(self, password, username='123456785'):
        return self.client.post('/api/auth/token/', {'username': username, 'password': password},
                                format='json', **self._otra_ip())

    def funcionario(self, password, **identificador):
        return self.client.post('/api/auth/admin/login/', {**identificador, 'password': password},
                                format='json', **self._otra_ip())

    def test_cinco_fallos_bloquean_aunque_la_clave_sea_correcta(self):
        self.assertEqual([self.postulante('mala').status_code for _ in range(5)], [401] * 5)
        r = self.postulante(self.CLAVE)
        self.assertEqual(r.status_code, 429)
        self.assertEqual(r.data['detail'], 'Demasiados intentos fallidos con esta cuenta. Se puede volver a intentar en 15 minutos.')
        self.assertEqual(r['Retry-After'], '900')
        self.assertNotIn('access', r.data)

    def test_un_ingreso_correcto_reinicia_la_cuenta(self):
        for _ in range(4):
            self.postulante('mala')
        self.assertEqual(self.postulante(self.CLAVE).status_code, 200)
        for _ in range(4):
            self.postulante('mala')
        self.assertEqual(self.postulante(self.CLAVE).status_code, 200)

    def test_el_bloqueo_vence(self):
        for _ in range(5):
            self.postulante('mala')
        ahora = time.time()
        with mock.patch('users.bloqueo.time.time', return_value=ahora + 14 * 60):
            self.assertEqual(self.postulante(self.CLAVE).status_code, 429)
        with mock.patch('users.bloqueo.time.time', return_value=ahora + 15 * 60 + 1):
            self.assertEqual(self.postulante(self.CLAVE).status_code, 200)

    def test_solo_se_bloquea_la_cuenta_atacada(self):
        CustomUser.objects.create_user(username='111111111', email='otra@example.com', password=self.CLAVE)
        for _ in range(5):
            self.postulante('mala')
        self.assertEqual(self.postulante(self.CLAVE, username='111111111').status_code, 200)

    def test_una_cuenta_inexistente_responde_igual(self):
        # Same answers as a real account: the lock doesn't reveal which accounts exist
        inexistente = [self.postulante('mala', username='222222222').status_code for _ in range(6)]
        existente = [self.postulante('mala').status_code for _ in range(6)]
        self.assertEqual(inexistente, existente)
        self.assertEqual(existente, [401] * 5 + [429])

    def test_funcionario_por_correo_sin_importar_mayusculas(self):
        for correo in ('jefe@muni.cl', 'JEFE@muni.cl', ' Jefe@Muni.cl ', 'jefe@MUNI.CL', 'jefe@muni.cl'):
            self.assertEqual(self.funcionario('mala', email=correo).status_code, 401)
        r = self.funcionario(self.CLAVE, email='jefe@muni.cl')
        self.assertEqual(r.status_code, 429)
        self.assertIn('15 minutos', r.data['error'])

    def test_funcionario_por_rut(self):
        for _ in range(5):
            self.funcionario('mala', rut='99999999K')
        self.assertEqual(self.funcionario(self.CLAVE, rut='99999999k').status_code, 429)
        # The lock is per identifier as typed: the email login of the same account still works
        self.assertEqual(self.funcionario(self.CLAVE, email='jefe@muni.cl').status_code, 200)


class AuditoriaCuentasPersonalTestCase(TestCase):
    """Every creation, disabling and enabling of a staff account leaves a row: who, which account, when."""

    def setUp(self):
        self.client = APIClient()
        self.jefe = CustomUser.objects.create_user(
            username='jefe@muni.cl', email='jefe@muni.cl', password='x', primer_nombre='Patricio',
            primer_apellido='Vega', is_inspector=True, can_create_admins=True)

    def filas(self):
        return list(RegistroCuentaPersonal.objects.order_by('id').values_list(
            'accion', 'cuenta_descripcion', 'rol', 'actor_descripcion'))

    def crear_revisor(self):
        return self.client.post('/api/auth/inspectors/create/', {
            'email': 'camila@muni.cl', 'password': clave_de_prueba(), 'rut': '22222222', 'rut_verificador': '2',
            'primer_nombre': 'Camila', 'primer_apellido': 'Rojas'}, format='json')

    def test_crear_deshabilitar_y_activar_desde_el_panel(self):
        self.client.force_authenticate(self.jefe)
        self.assertEqual(self.crear_revisor().status_code, 201)
        revisor = CustomUser.objects.get(email='camila@muni.cl')
        alternar = f'/api/auth/inspectors/{revisor.id}/toggle-status/'
        self.assertEqual(self.client.patch(alternar).status_code, 200)
        self.assertEqual(self.client.patch(alternar).status_code, 200)

        jefe = 'Patricio Vega (jefe@muni.cl) [Inspector Jefe]'
        self.assertEqual(self.filas(), [
            ('creada', 'Camila Rojas (camila@muni.cl)', 'Revisor', jefe),
            ('deshabilitada', 'Camila Rojas (camila@muni.cl)', 'Revisor', jefe),
            ('activada', 'Camila Rojas (camila@muni.cl)', 'Revisor', jefe),
        ])
        fila = RegistroCuentaPersonal.objects.first()
        self.assertEqual((fila.actor, fila.cuenta), (self.jefe, revisor))

    def test_rut_con_digito_verificador_y_correo_como_en_el_registro(self):
        self.client.force_authenticate(self.jefe)
        base = {'password': clave_de_prueba(), 'primer_nombre': 'Camila', 'primer_apellido': 'Rojas'}

        def crear(email, rut, dv):
            return self.client.post('/api/auth/inspectors/create/',
                                    {**base, 'email': email, 'rut': rut, 'rut_verificador': dv}, format='json')

        for rut, dv, mensaje in (('22222222', '3', 'dígito verificador'), ('22222222', '', 'dígito verificador'),
                                 ('222222', '2', '7 u 8 dígitos'), ('123456789', '0', '7 u 8 dígitos')):
            with self.subTest(rut=rut, dv=dv):
                respuesta = crear('nueva@muni.cl', rut, dv)
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn(mensaje, respuesta.data['error'])
        self.assertIn('correo', crear('a,b@muni.cl', '22222222', '2').data['error'])
        self.assertEqual(CustomUser.objects.filter(is_inspector=True).count(), 1)  # only the jefe

        # Stored like an applicant's: digits plus the check digit in capitals; email in lowercase
        respuesta = crear(' Camila@Muni.cl ', '76.354.771', 'k')
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        revisor = CustomUser.objects.get(email='camila@muni.cl')
        self.assertEqual((revisor.rut, revisor.rut_verificador, revisor.rut_completo, revisor.username),
                         ('76354771', 'K', '76354771K', '76354771K'))
        # The same email in other capitals, or the same RUT written differently, is a repeat
        self.assertIn('email', crear('CAMILA@muni.cl', '22222222', '2').data['error'])
        self.assertIn('RUT', crear('otra@muni.cl', '76354771', 'K').data['error'])

    def test_un_intento_rechazado_no_deja_registro(self):
        revisor = CustomUser.objects.create_user(username='r@muni.cl', email='r@muni.cl', password='x', is_inspector=True)
        self.client.force_authenticate(revisor)
        self.assertEqual(self.crear_revisor().status_code, 403)
        self.assertEqual(self.client.patch(f'/api/auth/inspectors/{self.jefe.id}/toggle-status/').status_code, 403)
        self.assertEqual(self.filas(), [])

    def test_el_registro_sobrevive_al_borrar_las_cuentas(self):
        self.client.force_authenticate(self.jefe)
        self.crear_revisor()
        CustomUser.objects.filter(email='camila@muni.cl').delete()
        self.jefe.delete()
        fila = RegistroCuentaPersonal.objects.get()
        self.assertEqual((fila.actor, fila.cuenta), (None, None))
        self.assertEqual(fila.cuenta_descripcion, 'Camila Rojas (camila@muni.cl)')
        self.assertIn('jefe@muni.cl', fila.actor_descripcion)

    def test_cambio_desde_el_admin_de_django(self):
        from django.contrib.admin.sites import site
        from django.test import RequestFactory
        superadmin = CustomUser.objects.create_superuser(username='su@muni.cl', email='su@muni.cl', password='x')
        request = RequestFactory().post('/')
        request.user = superadmin
        modelo_admin = site._registry[CustomUser]

        self.jefe.is_active = False
        modelo_admin.save_model(request, self.jefe, mock.Mock(changed_data=['is_active']), change=True)
        self.jefe.primer_nombre = 'Pato'  # another field: no row
        modelo_admin.save_model(request, self.jefe, mock.Mock(changed_data=['primer_nombre']), change=True)

        self.assertEqual(self.filas(), [('deshabilitada', 'Patricio Vega (jefe@muni.cl)', 'Inspector Jefe',
                                         'su@muni.cl [Superadministrador]')])
        self.assertFalse(CustomUser.objects.get(pk=self.jefe.pk).is_active)

    def test_el_registro_no_se_edita_en_el_admin(self):
        superadmin = CustomUser.objects.create_superuser(username='su@muni.cl', email='su@muni.cl', password='x')
        self.client.force_login(superadmin)
        self.client.force_authenticate(self.jefe)
        self.crear_revisor()
        fila = RegistroCuentaPersonal.objects.get()
        base = '/gestion-interna-muni/users/registrocuentapersonal/'
        self.assertEqual(self.client.get(base).status_code, 200)
        self.assertEqual(self.client.get(f'{base}add/').status_code, 403)
        self.assertEqual(self.client.post(f'{base}{fila.id}/delete/', {'post': 'yes'}).status_code, 403)
        self.assertTrue(RegistroCuentaPersonal.objects.filter(pk=fila.pk).exists())


class RegistroPostulanteTestCase(TestCase):
    """Sign-up: Spanish messages under each field, and RUT / passport / email never repeated."""

    def setUp(self):
        cache.clear()  # registration is rate limited
        self.client = APIClient()
        CustomUser.objects.create_user(username='111111111', email='ana@example.com', password='x',
                                       identification_type='rut', rut='11111111', rut_verificador='1',
                                       rut_completo='111111111')
        CustomUser.objects.create_user(username='AB123456', email='pas@example.com', password='x',
                                       identification_type='passport', passport='AB123456', rut_completo='AB123456')

    def datos(self, **cambios):
        base = {'identification_type': 'rut', 'rut': '12345678', 'rut_verificador': '5', 'person_type': 'natural',
                'primer_nombre': 'Luis', 'primer_apellido': 'Soto', 'segundo_apellido': 'Rojas',
                'email': 'luis@example.com', 'contraseña': 'Barco@Lento27', 'repetir_contraseña': 'Barco@Lento27'}
        return {**base, **cambios}

    def registrar(self, **cambios):
        cache.clear()
        return self.client.post('/api/auth/register/', self.datos(**cambios), format='json')

    def test_correo_repetido_en_espanol_aunque_cambien_las_mayusculas(self):
        for email in ('ana@example.com', 'ANA@Example.com', ' ana@example.com '):
            r = self.registrar(email=email)
            self.assertEqual(r.status_code, 400)
            self.assertIn('Ya existe una cuenta con este correo electrónico', r.data['errors']['email'])
            self.assertNotIn('custom user', str(r.data).lower())

    def test_rut_y_pasaporte_repetidos(self):
        r = self.registrar(rut='11.111.111', rut_verificador='1')
        self.assertIn('Ya existe una cuenta con este RUT', r.data['errors']['rut'])
        r = self.registrar(identification_type='passport', passport='ab123456')
        self.assertIn('Ya existe una cuenta con este pasaporte', r.data['errors']['passport'])

    def test_pasaporte_de_8_o_9_letras_o_numeros(self):
        for malo in ('AB12345', 'AB12345678', 'AB-123456', 'AB 12345'):
            r = self.registrar(identification_type='passport', passport=malo, email='p@example.com')
            self.assertEqual(r.data['errors']['passport'],
                             'El pasaporte debe tener 8 o 9 letras o números, sin espacios.', malo)
        for bueno, email in (('cd123456', 'ocho@example.com'), (' aa0025125 ', 'nueve@example.com')):
            r = self.registrar(identification_type='passport', passport=bueno, email=email)
            self.assertEqual(r.status_code, 201, r.content)
            self.assertEqual(CustomUser.objects.get(email=email).username, bueno.strip().upper())

    def test_todos_los_errores_a_la_vez(self):
        r = self.registrar(rut='12345678', rut_verificador='1', email='malo', primer_nombre='', segundo_apellido='R0jas',
                           contraseña='corta', repetir_contraseña='otra')
        errores = r.data['errors']
        self.assertEqual(set(errores), {'rut', 'email', 'primer_nombre', 'segundo_apellido', 'contraseña',
                                        'repetir_contraseña'})
        self.assertIn('dígito verificador', errores['rut'])
        self.assertIn('correo electrónico válido', errores['email'])
        self.assertEqual(errores['primer_nombre'], 'Ingresa tu primer nombre.')
        self.assertEqual(errores['segundo_apellido'], 'Usa solo letras.')
        self.assertEqual(errores['repetir_contraseña'], 'Las contraseñas no coinciden.')

    def test_registro_correcto_guarda_datos_normalizados(self):
        r = self.registrar(email='Luis.Soto@Example.com', rut='12.345.678', rut_verificador='5')
        self.assertEqual(r.status_code, 201, r.content)
        u = CustomUser.objects.get(email='luis.soto@example.com')
        self.assertEqual((u.rut, u.rut_verificador, u.rut_completo, u.username), ('12345678', '5', '123456785', '123456785'))
        # The same person can't register again
        self.assertEqual(self.registrar(email='otro@example.com').status_code, 400)

    def test_disponibilidad_mientras_se_llena_el_formulario(self):
        url = '/api/auth/register/disponibilidad/'
        r = self.client.get(url, {'email': 'ANA@example.com', 'rut': '11.111.111', 'dv': '1'}).data
        self.assertFalse(r['email']['disponible'])
        self.assertIn('correo electrónico', r['email']['mensaje'])
        self.assertFalse(r['rut']['disponible'])
        r = self.client.get(url, {'email': 'libre@example.com', 'rut': '12345678', 'dv': '5', 'passport': 'zz999999'}).data
        self.assertTrue(r['email']['disponible'] and r['rut']['disponible'] and r['passport']['disponible'])
        self.assertFalse(self.client.get(url, {'passport': 'ab123456'}).data['passport']['disponible'])


class MiCuentaTestCase(TestCase):
    """ "Mi cuenta" (PUT /api/auth/user/update/) follows the sign-up's rules."""

    def setUp(self):
        self.client = APIClient()
        self.user = CustomUser.objects.create_user(
            username='123456785', email='ana@example.com', password=clave_de_prueba(), rut_completo='123456785',
            primer_nombre='Ana', primer_apellido='Soto', segundo_apellido='Rojas')
        self.client.force_authenticate(self.user)

    def _guardar(self, **cambios):
        datos = {'primer_nombre': 'Ana', 'segundo_nombre': '', 'primer_apellido': 'Soto',
                 'segundo_apellido': 'Rojas', 'email': 'ana@example.com', **cambios}
        return self.client.put('/api/auth/user/update/', datos, format='json')

    def test_datos_validos(self):
        response = self._guardar(segundo_nombre='María', email='  ANA.SOTO@Example.com ')
        self.assertEqual(response.status_code, 200, response.data)
        self.user.refresh_from_db()
        self.assertEqual((self.user.segundo_nombre, self.user.email), ('María', 'ana.soto@example.com'))

    def test_no_se_borran_el_nombre_ni_los_apellidos(self):
        for campo in ('primer_nombre', 'primer_apellido', 'segundo_apellido'):
            with self.subTest(campo=campo):
                response = self._guardar(**{campo: '  '})
                self.assertEqual(response.status_code, 400)
                self.assertIn('Ingresa tu', str(response.data[campo]))
        self.user.refresh_from_db()
        self.assertEqual(self.user.segundo_apellido, 'Rojas')

    def test_solo_letras_en_los_nombres(self):
        response = self._guardar(primer_nombre='Ana2')
        self.assertEqual(response.status_code, 400)
        self.assertIn('solo letras', str(response.data['primer_nombre']))

    def test_correo_valido_y_de_nadie_mas(self):
        CustomUser.objects.create_user(username='otro', email='otro@example.com', password=clave_de_prueba())
        for correo, mensaje in (('a,b@c.cl', 'correo electrónico válido'), ('sin-arroba.cl', 'correo electrónico válido'),
                                ('OTRO@example.com', 'Ya existe otra cuenta')):
            with self.subTest(correo=correo):
                response = self._guardar(email=correo)
                self.assertEqual(response.status_code, 400)
                self.assertIn(mensaje, str(response.data['email']))

    def test_persona_juridica_sin_nombres(self):
        self.user.person_type = 'juridica'
        self.user.primer_nombre = self.user.primer_apellido = self.user.segundo_apellido = None
        self.user.razon_social = 'Club Deportivo Norte'
        self.user.save()
        response = self._guardar(primer_nombre='Intruso')
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertIsNone(self.user.primer_nombre)

    def test_el_personal_no_tiene_segundo_apellido_obligatorio(self):
        self.user.is_inspector = True
        self.user.save()
        self.assertEqual(self._guardar(segundo_apellido='').status_code, 200)


class InicioDeSesionConPasaporteTestCase(TestCase):
    def test_quien_se_registra_con_pasaporte_puede_entrar_con_el(self):
        cache.clear()
        clave = clave_de_prueba()
        registro = APIClient().post('/api/auth/register/', {
            'identification_type': 'passport', 'passport': 'ab123456', 'person_type': 'natural',
            'primer_nombre': 'John', 'primer_apellido': 'Smith', 'segundo_apellido': 'Brown',
            'email': 'john@example.com', 'contraseña': clave, 'repetir_contraseña': clave,
        }, format='json')
        self.assertEqual(registro.status_code, 201, registro.data)
        # What the login page sends with "Pasaporte" chosen: letters and digits, in capitals
        login = APIClient().post('/api/auth/token/', {'username': 'AB123456', 'password': clave}, format='json')
        self.assertEqual(login.status_code, 200)
