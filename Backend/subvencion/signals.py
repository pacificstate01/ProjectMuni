# subvencion/signals.py
import logging
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone
from .models import Form2ASubmission, Form2BSubmission

logger = logging.getLogger(__name__)

try:
    from backend.models import Postulacion
    POSTULACION_AVAILABLE = True
except ImportError:
    logger.warning("Postulacion model not found in backend.models")
    POSTULACION_AVAILABLE = False


@receiver(post_save, sender=Form2ASubmission)
def handle_form2a_submission(sender, instance, created, **kwargs):
    if not POSTULACION_AVAILABLE:
        return
    
    # Only process if form is submitted and has a concurso
    if instance.estado == 'enviada' and instance.concurso:
        logger.info(f"Form2A enviada - Creando Postulación para usuario {instance.user} en concurso {instance.concurso.id}")
        
        try:
            # Get or create Postulacion
            postulacion, created = Postulacion.objects.get_or_create(
                concurso=instance.concurso,
                usuario=instance.user,
                defaults={
                    'form2a_completado': True,
                    'form2a_fecha_completado': instance.fecha_envio or instance.fecha_actualizacion,
                    'estado': 'borrador'
                }
            )
            
            # If it already exists, update it
            if not created:
                postulacion.form2a_completado = True
                postulacion.form2a_fecha_completado = instance.fecha_envio or instance.fecha_actualizacion
                postulacion.save()
            
            logger.info(f"Postulación actualizada: #{postulacion.id}")
            
        except Exception as e:
            logger.error(f"Error creando Postulación: {e}", exc_info=True)


@receiver(post_save, sender=Form2BSubmission)
def handle_form2b_submission(sender, instance, created, **kwargs):
    if not POSTULACION_AVAILABLE:
        return
    
    # Only process if form is submitted and has a concurso
    if instance.estado == 'enviada' and instance.concurso:
        logger.info(f"Form2B enviada - Actualizando Postulación para usuario {instance.user} en concurso {instance.concurso.id}")
        
        try:
            # Get or create Postulacion
            postulacion, created = Postulacion.objects.get_or_create(
                concurso=instance.concurso,
                usuario=instance.user,
                defaults={
                    'form2b_completado': True,
                    'form2b_fecha_completado': instance.fecha_envio or instance.fecha_actualizacion,
                    'estado': 'borrador'
                }
            )
            
            # If it already exists, update it
            if not created:
                postulacion.form2b_completado = True
                postulacion.form2b_fecha_completado = instance.fecha_envio or instance.fecha_actualizacion
                postulacion.save()
            
            logger.info(f"Postulación actualizada: #{postulacion.id}")
            
            # Auto-send if both forms are complete
            if (postulacion.form2a_completado and 
                postulacion.form2b_completado and 
                postulacion.estado == 'borrador'):
                
                postulacion.estado = 'enviada'
                postulacion.fecha_envio = timezone.now()
                postulacion.save()
                logger.info(f"Postulación #{postulacion.id} auto-enviada!")
                
        except Exception as e:
            logger.error(f"Error actualizando Postulación: {e}", exc_info=True)