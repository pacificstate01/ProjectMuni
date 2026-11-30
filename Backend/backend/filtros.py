import django_filters
from django.db.models import Q

from .models import Postulacion


class PostulacionFilter(django_filters.FilterSet):
    """
    Filters of the postulaciones list. fecha_desde / fecha_hasta (AAAA-MM-DD) are
    inclusive local days (America/Santiago) of the submission date.
    """
    fecha_desde = django_filters.DateFilter(field_name='fecha_envio', lookup_expr='date__gte')
    fecha_hasta = django_filters.DateFilter(field_name='fecha_envio', lookup_expr='date__lte')
    # Historial: ?archivada=true (archived by itself or with its concurso), false = the current ones.
    # ?concurso_archivado=true limits it to the postulaciones of archived concursos.
    archivada = django_filters.BooleanFilter(method='filtrar_historial')
    concurso_archivado = django_filters.BooleanFilter(field_name='concurso__archivado')
    anio = django_filters.NumberFilter(field_name='concurso__fecha_apertura', lookup_expr='year')

    def filtrar_historial(self, queryset, name, value):
        en_historial = Q(archivada=True) | Q(concurso__archivado=True)
        return queryset.filter(en_historial) if value else queryset.exclude(en_historial)

    class Meta:
        model = Postulacion
        fields = ['estado', 'concurso', 'form2a_completado', 'form2b_completado']
