from django.apps import AppConfig


class SubvencionConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'subvencion'

    def ready(self):
        import subvencion.signals  # noqa: F401 — Register post_save signals
