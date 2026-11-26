import re

from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from .models import CustomUser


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
        uid, token = re.search(r'/restablecer/([^/]+)/(\S+)', mail.outbox[0].body).groups()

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

    def test_contrasenas_sin_complejidad_se_rechazan_en_todos_los_flujos(self):
        self.user.is_inspector = self.user.can_create_admins = True
        self.user.save()
        self.client.post('/api/auth/password-reset/', {'email': 'vecino@example.com'}, format='json')
        uid, token = re.search(r'/restablecer/([^/]+)/(\S+)', mail.outbox[0].body).groups()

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

    def test_inspector_jefe_crea_y_gestiona_jefes_pero_no_al_superadmin(self):
        def cuenta(nombre, **kw):
            return CustomUser.objects.create_user(username=nombre, email=f'{nombre}@example.com', password='x',
                                                  is_inspector=True, **kw)
        jefe, otro_jefe = cuenta('jefe', can_create_admins=True), cuenta('jefe2', can_create_admins=True)
        revisor = cuenta('revisor')
        superadmin = cuenta('super', can_create_admins=True, is_superuser=True)
        datos = {'password': 'Barco@Lento27', 'rut_verificador': '2', 'primer_nombre': 'Ana',
                 'primer_apellido': 'Soto', 'can_create_admins': True}

        def crear(n):
            return self.client.post('/api/auth/inspectors/create/',
                                    {**datos, 'email': f'n{n}@example.com', 'rut': f'2222222{n}',
                                     'is_superuser': True}, format='json')

        def alternar(u):
            return self.client.patch(f'/api/auth/inspectors/{u.id}/toggle-status/').status_code

        self.client.force_authenticate(revisor)
        self.assertEqual((crear(1).status_code, alternar(otro_jefe)), (403, 403))

        self.client.force_authenticate(jefe)
        self.assertEqual(crear(2).status_code, 201)
        nuevo = CustomUser.objects.get(email='n2@example.com')
        self.assertTrue(nuevo.can_create_admins)
        self.assertFalse(nuevo.is_superuser)  # can't be granted through the API
        self.assertEqual([alternar(u) for u in (revisor, otro_jefe, superadmin, jefe)], [200, 200, 403, 400])

        self.client.force_authenticate(superadmin)
        self.assertEqual((crear(3).status_code, alternar(jefe)), (201, 200))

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
        respuestas = [self._login('incorrecta') for _ in range(11)]
        self.assertEqual([r.status_code for r in respuestas[:10]], [401] * 10)
        self.assertEqual(respuestas[10].status_code, 429)
        # Spanish message: DRF's translation says "regulada (throttled)"
        self.assertRegex(str(respuestas[10].data['detail']),
                         r'^Demasiadas solicitudes\. Intente nuevamente en \d+ (segundos?|minutos?)\.$')
