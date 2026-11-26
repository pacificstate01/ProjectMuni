import django_filters

from .models import Postulacion


class PostulacionFilter(django_filters.FilterSet):
    """
    Filters of the postulaciones list. fecha_desde / fecha_hasta (AAAA-MM-DD) are
    inclusive local days (America/Santiago) of the submission date.
    """
    fecha_desde = django_filters.DateFilter(field_name='fecha_envio', lookup_expr='date__gte')
    fecha_hasta = django_filters.DateFilter(field_name='fecha_envio', lookup_expr='date__lte')

    class Meta:
        model = Postulacion
        fields = ['estado', 'concurso', 'form2a_completado', 'form2b_completado']
