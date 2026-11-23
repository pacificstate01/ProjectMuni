# subvencion/signals.py
import logging
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone
from .models import Form2ASubmission, Form2BSubmission
from backend import estados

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
    
    # Process whenever there is a concurso linked (both borrador and enviada)
    if instance.concurso:
        logger.info(f"Form2A guardada ({instance.estado}) - Sincronizando Postulación para usuario {instance.user} en concurso {instance.concurso.id}")
        
        try:
            # Get or create Postulacion draft as soon as form is saved
            postulacion, was_created = Postulacion.objects.get_or_create(
                concurso=instance.concurso,
                usuario=instance.user,
                defaults={
                    'form2a_completado': instance.estado == estados.ENVIADA,
                    'form2a_fecha_completado': instance.fecha_envio or instance.fecha_actualizacion,
                    'estado': estados.BORRADOR
                }
            )
            
            # If it already exists and isn't already submitted, update form2a status
            if not was_created:
                # Only update form completion status; don't downgrade a submitted postulacion
                if instance.estado == estados.ENVIADA:
                    postulacion.form2a_completado = True
                    postulacion.form2a_fecha_completado = instance.fecha_envio or instance.fecha_actualizacion
                    postulacion.save()
            
            logger.info(f"Postulación {'creada' if was_created else 'actualizada'}: #{postulacion.id} (estado: {postulacion.estado})")
            
        except Exception as e:
            logger.error(f"Error sincronizando Postulación desde Form2A: {e}", exc_info=True)


@receiver(post_save, sender=Form2BSubmission)
def handle_form2b_submission(sender, instance, created, **kwargs):
    if not POSTULACION_AVAILABLE:
        return
    
    # Process whenever there is a concurso linked (both borrador and enviada)
    if instance.concurso:
        logger.info(f"Form2B guardada ({instance.estado}) - Sincronizando Postulación para usuario {instance.user} en concurso {instance.concurso.id}")
        
        try:
            # Get or create Postulacion draft as soon as form is saved
            postulacion, was_created = Postulacion.objects.get_or_create(
                concurso=instance.concurso,
                usuario=instance.user,
                defaults={
                    'form2b_completado': instance.estado == estados.ENVIADA,
                    'form2b_fecha_completado': instance.fecha_envio or instance.fecha_actualizacion,
                    'estado': estados.BORRADOR
                }
            )
            
            # If it already exists and isn't already submitted, update form2b status
            if not was_created:
                if instance.estado == estados.ENVIADA:
                    postulacion.form2b_completado = True
                    postulacion.form2b_fecha_completado = instance.fecha_envio or instance.fecha_actualizacion
                    postulacion.save()
            
            logger.info(f"Postulación {'creada' if was_created else 'actualizada'}: #{postulacion.id} (estado: {postulacion.estado})")
                
        except Exception as e:
            logger.error(f"Error sincronizando Postulación desde Form2B: {e}", exc_info=True)