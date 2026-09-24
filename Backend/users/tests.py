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
            'current_password': 'Clave-Segura-2026', 'new_password': 'Otra-Clave-2027', 'confirm_password': 'Otra-Clave-2027',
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
            'uid': uid, 'token': token, 'new_password': 'Nueva-Clave-2027', 'confirm_password': 'Nueva-Clave-2027',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self._login('Nueva-Clave-2027').status_code, 200)

        # The link works only once
        response = self.client.post('/api/auth/password-reset/confirm/', {
            'uid': uid, 'token': token, 'new_password': 'Otra-Mas-2028', 'confirm_password': 'Otra-Mas-2028',
        }, format='json')
        self.assertEqual(response.status_code, 400)

    def test_recuperacion_no_revela_correos_registrados(self):
        registrado = self.client.post('/api/auth/password-reset/', {'email': 'vecino@example.com'}, format='json')
        desconocido = self.client.post('/api/auth/password-reset/', {'email': 'nadie@example.com'}, format='json')
        self.assertEqual(registrado.status_code, desconocido.status_code)
        self.assertEqual(registrado.data, desconocido.data)
        self.assertEqual(len(mail.outbox), 1)

    def test_login_limitado_por_intentos(self):
        codes = [self._login('incorrecta').status_code for _ in range(11)]
        self.assertEqual(codes[:10], [401] * 10)
        self.assertEqual(codes[10], 429)
