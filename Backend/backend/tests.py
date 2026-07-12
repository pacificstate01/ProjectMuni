from django.test import TestCase
from django.utils import timezone
from django.contrib.auth import get_user_model
from backend.models import Concurso, Postulacion

User = get_user_model()

class PostulacionFolioTestCase(TestCase):
    def setUp(self):
        # Create a test user
        self.user = User.objects.create_user(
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
