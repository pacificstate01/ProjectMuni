import sys
import re

file_path = r'c:\Users\andre\Desktop\Proyectos_Andre\ProjectMuni\Backend\backend\analytics.py'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Helper function to inject
helper_code = """
def _get_date_filters(request, prefix=''):
    filters = {}
    fecha_desde = request.query_params.get('fecha_desde')
    fecha_hasta = request.query_params.get('fecha_hasta')
    years_param = request.query_params.get('years')
    
    if fecha_desde:
        filters[f'{prefix}fecha_creacion__gte'] = fecha_desde + ' 00:00:00'
    if fecha_hasta:
        filters[f'{prefix}fecha_creacion__lte'] = fecha_hasta + ' 23:59:59'
    if years_param:
        years_list = [y.strip() for y in years_param.split(',') if y.strip()]
        if years_list:
            filters[f'{prefix}fecha_creacion__year__in'] = years_list
    return filters

def _filter_postulaciones(queryset, request, prefix=''):
    concurso_id = request.query_params.get('concurso')
    estados_param = request.query_params.get('estados')
    
    if concurso_id:
        queryset = queryset.filter(**{f'{prefix}concurso_id': concurso_id})
    if estados_param:
        estados_list = [e.strip() for e in estados_param.split(',') if e.strip()]
        if estados_list:
            queryset = queryset.filter(**{f'{prefix}estado__in': estados_list})
            
    date_filters = _get_date_filters(request, prefix)
    if date_filters:
        queryset = queryset.filter(**date_filters)
        
    return queryset
"""

# Inject helper function before analytics_dashboard
content = content.replace("def analytics_dashboard(request):", helper_code + "\n\n@api_view(['GET'])\n@permission_classes([IsAuthenticated])\ndef analytics_dashboard(request):")

# Update analytics_dashboard
content = content.replace("total_postulaciones = Postulacion.objects.count()", "base_qs = _filter_postulaciones(Postulacion.objects.all(), request)\n    total_postulaciones = base_qs.count()")
content = content.replace("aprobadas = Postulacion.objects.filter(estado='aprobada').count()", "aprobadas = base_qs.filter(estado='aprobada').count()")
content = content.replace("rechazadas = Postulacion.objects.filter(estado='rechazada').count()", "rechazadas = base_qs.filter(estado='rechazada').count()")
content = content.replace("subsanacion = Postulacion.objects.filter(estado='subsanacion').count()", "subsanacion = base_qs.filter(estado='subsanacion').count()")
content = content.replace("enviadas = Postulacion.objects.filter(estado='enviada').count()", "enviadas = base_qs.filter(estado='enviada').count()")
content = content.replace("resolved = Postulacion.objects.filter", "resolved = base_qs.filter")
content = content.replace("borrador = Postulacion.objects.filter(estado='borrador').count()", "borrador = base_qs.filter(estado='borrador').count()")
content = content.replace("revisando = Postulacion.objects.filter(estado='revisando').count()", "revisando = base_qs.filter(estado='revisando').count()")

# We can remove active_users and User.objects.count() since we won't show them anymore on the dashboard, 
# or just leave them in the backend but ignore them in frontend. Let's leave them in backend to avoid breaking anything.

# Update postulaciones_por_concurso
# Instead of Concurso.objects.annotate, it's easier to filter Postulacion and group by concurso
new_por_concurso = """
    base_qs = _filter_postulaciones(Postulacion.objects.all(), request)
    concursos = base_qs.values('concurso__id', 'concurso__nombre').annotate(
        total=Count('id'),
        borrador=Count('id', filter=Q(estado='borrador')),
        enviadas=Count('id', filter=Q(estado='enviada')),
        revisando=Count('id', filter=Q(estado='revisando')),
        aprobadas=Count('id', filter=Q(estado='aprobada')),
        rechazadas=Count('id', filter=Q(estado='rechazada')),
        subsanacion=Count('id', filter=Q(estado='subsanacion')),
    ).order_by('-total')

    result = []
    for c in concursos:
        if c['concurso__id']:
            result.append({
                'id': c['concurso__id'],
                'nombre': c['concurso__nombre'],
                'total': c['total'],
                'borrador': c['borrador'],
                'enviadas': c['enviadas'],
                'revisando': c['revisando'],
                'aprobadas': c['aprobadas'],
                'rechazadas': c['rechazadas'],
                'subsanacion': c['subsanacion'],
            })
    return Response(result)
"""
content = re.sub(r'concursos = Concurso\.objects\.annotate\(.*?\)\.order_by\(\'-id\'\)\n\n    return Response\(list\(concursos\)\)', new_por_concurso.strip(), content, flags=re.DOTALL)

# Update status_distribution
new_status = """
    base_qs = _filter_postulaciones(Postulacion.objects.all(), request)
    distribution = base_qs.values('estado').annotate(
        count=Count('id')
    ).order_by('estado')
"""
content = content.replace("distribution = Postulacion.objects.values('estado').annotate(\n        count=Count('id')\n    ).order_by('estado')", new_status.strip())

# Update timeline
new_timeline = """
    base_qs = _filter_postulaciones(Postulacion.objects.all(), request)
    monthly_data = (
        base_qs
        .filter(fecha_envio__isnull=False, fecha_envio__gte=twelve_months_ago)
        .annotate(month=TruncMonth('fecha_envio'))
        .values('month')
        .annotate(count=Count('id'))
        .order_by('month')
    )
"""
content = content.replace("monthly_data = (\n        Postulacion.objects\n        .filter(fecha_envio__isnull=False, fecha_envio__gte=twelve_months_ago)\n        .annotate(month=TruncMonth('fecha_envio'))\n        .values('month')\n        .annotate(count=Count('id'))\n        .order_by('month')\n    )", new_timeline.strip())

# Update form_insights
# We just need to apply `_filter_postulaciones(..., request, prefix='postulacion__')` to Form2ASubmission and Form2BSubmission
content = content.replace("Form2ASubmission.objects\n            .filter(estado__in=['enviada', 'aprobada', 'rechazada', 'subsanacion'])\n            .exclude(paso1_data__institucion='')", "_filter_postulaciones(Form2ASubmission.objects, request, 'postulacion__').filter(estado__in=['enviada', 'aprobada', 'rechazada', 'subsanacion']).exclude(paso1_data__institucion='')")
content = content.replace("Form2ASubmission.objects\n            .filter(estado__in=['enviada', 'aprobada', 'rechazada', 'subsanacion'])\n            .exclude(paso1_data__banco='')", "_filter_postulaciones(Form2ASubmission.objects, request, 'postulacion__').filter(estado__in=['enviada', 'aprobada', 'rechazada', 'subsanacion']).exclude(paso1_data__banco='')")
content = content.replace("Form2ASubmission.objects\n            .filter(estado__in=['enviada', 'aprobada', 'rechazada', 'subsanacion'])\n            .exclude(paso1_data__tipo_cuenta='')", "_filter_postulaciones(Form2ASubmission.objects, request, 'postulacion__').filter(estado__in=['enviada', 'aprobada', 'rechazada', 'subsanacion']).exclude(paso1_data__tipo_cuenta='')")

content = content.replace("for paso1 in Form2ASubmission.objects.filter", "for paso1 in _filter_postulaciones(Form2ASubmission.objects, request, 'postulacion__').filter")
content = content.replace("form2a_subsanaciones = Form2ASubmission.objects.filter(estado='subsanacion').count()", "form2a_subsanaciones = _filter_postulaciones(Form2ASubmission.objects, request, 'postulacion__').filter(estado='subsanacion').count()")
content = content.replace("form2b_subsanaciones = Form2BSubmission.objects.filter(estado='subsanacion').count()", "form2b_subsanaciones = _filter_postulaciones(Form2BSubmission.objects, request, 'postulacion__').filter(estado='subsanacion').count()")

content = content.replace("form2a_borradores = Form2ASubmission.objects.filter(estado='borrador').count()", "form2a_borradores = _filter_postulaciones(Form2ASubmission.objects, request, 'postulacion__').filter(estado='borrador').count()")
content = content.replace("form2a_enviadas = Form2ASubmission.objects.filter(estado='enviada').count()", "form2a_enviadas = _filter_postulaciones(Form2ASubmission.objects, request, 'postulacion__').filter(estado='enviada').count()")
content = content.replace("form2b_borradores = Form2BSubmission.objects.filter(estado='borrador').count()", "form2b_borradores = _filter_postulaciones(Form2BSubmission.objects, request, 'postulacion__').filter(estado='borrador').count()")
content = content.replace("form2b_enviadas = Form2BSubmission.objects.filter(estado='enviada').count()", "form2b_enviadas = _filter_postulaciones(Form2BSubmission.objects, request, 'postulacion__').filter(estado='enviada').count()")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Backend analytics.py updated successfully.")
