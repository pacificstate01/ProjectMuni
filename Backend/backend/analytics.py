"""
Analytics API views for the admin dashboard.
Provides KPIs, chart data, form insights, and CSV export.
"""
import csv
import logging
from datetime import timedelta

from django.http import HttpResponse
from django.utils import timezone
from django.db import models
from django.db.models import Count, Q
from django.db.models.functions import TruncMonth
from django.contrib.auth import get_user_model

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Concurso, HistorialEstado, Postulacion
from . import estados
from subvencion.models import Form2ASubmission, Form2BSubmission

User = get_user_model()
logger = logging.getLogger(__name__)


NO_AUTORIZADO = {'error': 'La analítica solo está disponible para el Inspector Jefe y el superadministrador.'}


def _puede_ver_analitica(user):
    """The analytics (and its exports) are only for the Inspector Jefe and the superadmin."""
    return user.is_superuser or (user.is_inspector and user.can_create_admins)


# Reviewer decisions that stop the review clock
DECISIONES_REVISION = (estados.ADMISIBLE, estados.NO_ADMISIBLE, estados.REQUIERE_SUBSANACION)


def revisiones_medidas(postulaciones):
    """
    Yields one dict per measured review of `postulaciones`: postulacion_id,
    usuario_id (who decided), inicio, fin and segundos.

    The clock starts when the reviewer presses "Iniciar revisión" (it goes to
    "en revisión", recorded in the history) and stops at the decision:
    admisible, no admisible or subsanación. A postulación re-sent after a
    subsanación is started again and that second review is measured on its own.
    """
    cambios = (
        HistorialEstado.objects.filter(postulacion__in=postulaciones)
        .order_by('postulacion_id', 'fecha', 'id')
        .values_list('postulacion_id', 'estado_nuevo', 'usuario_id', 'fecha')
    )
    inicio = {}  # postulación -> when its current review started
    for postulacion_id, estado_nuevo, usuario_id, fecha in cambios.iterator():
        if estado_nuevo == estados.EN_REVISION:
            inicio[postulacion_id] = fecha
        elif estado_nuevo in DECISIONES_REVISION and postulacion_id in inicio:
            empezo = inicio.pop(postulacion_id)
            yield {'postulacion_id': postulacion_id, 'usuario_id': usuario_id, 'inicio': empezo, 'fin': fecha,
                   'segundos': (fecha - empezo).total_seconds()}


def tiempos_de_revision(postulaciones):
    """Yields (usuario_id, horas) for every reviewer decision on `postulaciones` (see revisiones_medidas)."""
    for r in revisiones_medidas(postulaciones):
        yield r['usuario_id'], r['segundos'] / 3600


def _celda(value):
    """
    Neutralizes spreadsheet formulas in user-provided text (CSV/Excel injection):
    a cell starting with =, +, -, @ would be executed by Excel.
    """
    if isinstance(value, str) and value[:1] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + value
    return value


def _get_date_filters(request, prefix=''):
    filters = {}
    fecha_desde = request.query_params.get('fecha_desde')
    fecha_hasta = request.query_params.get('fecha_hasta')
    years_param = request.query_params.get('years')
    
    if fecha_desde:
        filters[f'{prefix}fecha_creacion__date__gte'] = fecha_desde
    if fecha_hasta:
        filters[f'{prefix}fecha_creacion__date__lte'] = fecha_hasta
    if years_param:
        years_list = [y.strip() for y in years_param.split(',') if y.strip()]
        if years_list:
            filters[f'{prefix}fecha_creacion__year__in'] = years_list
    return filters

# Postulación states whose forms are counted in form insights (kept as before: excludes en_revision)
_FORMS_PRESENTADOS = (estados.ENVIADA, estados.ADMISIBLE, estados.NO_ADMISIBLE, estados.REQUIERE_SUBSANACION)
# Form querysets are filtered through their postulación (concurso, estado, dates)
_VIA_POSTULACION = 'postulacion__'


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


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def analytics_dashboard(request):
    """
    Returns all KPIs in a single call for the analytics dashboard.
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    now = timezone.now()
    thirty_days_ago = now - timedelta(days=30)

    base_qs = _filter_postulaciones(Postulacion.objects.all(), request)
    total_postulaciones = base_qs.count()
    admisibles = base_qs.filter(estado=estados.ADMISIBLE).count()
    no_admisibles = base_qs.filter(estado=estados.NO_ADMISIBLE).count()
    requiere_subsanacion = base_qs.filter(estado=estados.REQUIERE_SUBSANACION).count()
    enviadas = base_qs.filter(estado=estados.ENVIADA).count()
    anuladas = base_qs.filter(estado=estados.ANULADA).count()

    # Average review time: from the moment a reviewer opens the postulación until
    # their decision (admisible, no admisible or subsanación)
    horas = [h for _, h in tiempos_de_revision(base_qs)]
    promedio_revision_horas = round(sum(horas) / len(horas), 2) if horas else None

    # Active users (last 30 days)
    active_users = User.objects.filter(last_login__gte=thirty_days_ago).count()

    # Concurso stats
    concursos_activos = Concurso.objects.filter(estado='activo').count()
    concursos_total = Concurso.objects.count()

    borrador = base_qs.filter(estado=estados.BORRADOR).count()
    en_revision = base_qs.filter(estado=estados.EN_REVISION).count()

    # Percentages for all states
    def pct(n): return round((n / total_postulaciones * 100), 1) if total_postulaciones > 0 else 0

    return Response({
        'total_postulaciones': total_postulaciones,
        'admisibles': admisibles,
        'no_admisibles': no_admisibles,
        'enviadas_pendientes': enviadas,
        'requiere_subsanacion': requiere_subsanacion,
        'borrador': borrador,
        'en_revision': en_revision,
        'tasa_admisibilidad': pct(admisibles),
        'tasa_no_admisibilidad': pct(no_admisibles),
        'tasa_enviadas': pct(enviadas),
        'tasa_subsanacion': pct(requiere_subsanacion),
        'tasa_borrador': pct(borrador),
        'tasa_en_revision': pct(en_revision),
        'anuladas': anuladas,
        'tasa_anuladas': pct(anuladas),
        'promedio_revision_horas': promedio_revision_horas,
        'revisiones_medidas': len(horas),
        'usuarios_activos_30d': active_users,
        'total_usuarios': User.objects.count(),
        'concursos_activos': concursos_activos,
        'concursos_total': concursos_total,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def postulaciones_por_concurso(request):
    """
    Returns postulacion counts grouped by concurso and status.
    Used for the stacked bar chart.
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    base_qs = _filter_postulaciones(Postulacion.objects.all(), request)
    concursos = base_qs.values('concurso__id', 'concurso__nombre').annotate(
        total=Count('id'),
        borrador=Count('id', filter=Q(estado=estados.BORRADOR)),
        enviadas=Count('id', filter=Q(estado=estados.ENVIADA)),
        en_revision=Count('id', filter=Q(estado=estados.EN_REVISION)),
        admisibles=Count('id', filter=Q(estado=estados.ADMISIBLE)),
        no_admisibles=Count('id', filter=Q(estado=estados.NO_ADMISIBLE)),
        requiere_subsanacion=Count('id', filter=Q(estado=estados.REQUIERE_SUBSANACION)),
        anuladas=Count('id', filter=Q(estado=estados.ANULADA)),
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
                'en_revision': c['en_revision'],
                'admisibles': c['admisibles'],
                'no_admisibles': c['no_admisibles'],
                'requiere_subsanacion': c['requiere_subsanacion'],
                'anuladas': c['anuladas'],
            })
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def status_distribution(request):
    """
    Returns overall status distribution across all postulaciones.
    Used for the donut/pie chart.
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    base_qs = _filter_postulaciones(Postulacion.objects.all(), request)
    distribution = base_qs.values('estado').annotate(
        count=Count('id')
    ).order_by('estado')

    result = [
        {
            'estado': item['estado'],
            'label': estados.ETIQUETAS.get(item['estado'], item['estado']),
            'count': item['count']
        }
        for item in distribution
    ]

    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def timeline(request):
    """
    Returns postulacion submissions grouped by month.
    Used for the line/area chart.
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    # Get submissions over time (by month) — limited to last 12 months
    twelve_months_ago = timezone.now() - timedelta(days=365)
    base_qs = _filter_postulaciones(Postulacion.objects.all(), request)
    monthly_data = (
        base_qs
        .filter(fecha_envio__isnull=False, fecha_envio__gte=twelve_months_ago)
        .annotate(month=TruncMonth('fecha_envio'))
        .values('month')
        .annotate(count=Count('id'))
        .order_by('month')
    )

    result = [
        {
            'month': item['month'].strftime('%Y-%m'),
            'month_label': item['month'].strftime('%b %Y'),
            'count': item['count']
        }
        for item in monthly_data
    ]

    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def form_insights(request):
    """
    Parses JSONField data from Form2A submissions to extract insights:
    - Top institutions
    - Bank distribution
    - Account type distribution
    - Subsanación frequency by form type
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    # Top institutions: promoted column Postulacion.nombre_institucion (not the JSON)
    institutions_qs = (
        _filter_postulaciones(Postulacion.objects, request).filter(estado__in=_FORMS_PRESENTADOS)
        .exclude(nombre_institucion='')
        .values(name=models.F('nombre_institucion'))
        .annotate(count=Count('id'))
        .order_by('-count')[:10]
    )
    top_institutions = [{'name': r['name'], 'count': r['count']} for r in institutions_qs]

    # Bank / account type are not promoted yet: read from the F-2.A JSON
    try:
        banks_qs = (
            _filter_postulaciones(Form2ASubmission.objects, request, _VIA_POSTULACION).filter(postulacion__estado__in=_FORMS_PRESENTADOS).exclude(paso1_data__banco='')
            .values(name=models.F('paso1_data__banco'))
            .annotate(count=Count('id'))
            .order_by('-count')
        )
        bank_distribution = [{'name': r['name'], 'count': r['count']} for r in banks_qs if r['name']]

        acct_qs = (
            _filter_postulaciones(Form2ASubmission.objects, request, _VIA_POSTULACION).filter(postulacion__estado__in=_FORMS_PRESENTADOS).exclude(paso1_data__tipo_cuenta='')
            .values(name=models.F('paso1_data__tipo_cuenta'))
            .annotate(count=Count('id'))
            .order_by('-count')
        )
        acct_distribution = [{'name': r['name'], 'count': r['count']} for r in acct_qs if r['name']]
    except Exception:
        # Fallback to Python iteration if JSON lookups fail
        banks = {}
        account_types = {}
        for paso1 in _filter_postulaciones(Form2ASubmission.objects, request, _VIA_POSTULACION).filter(
            postulacion__estado__in=_FORMS_PRESENTADOS
        ).values_list('paso1_data', flat=True):
            if isinstance(paso1, dict):
                bank = paso1.get('banco', '').strip()
                if bank:
                    banks[bank] = banks.get(bank, 0) + 1
                acct = paso1.get('tipo_cuenta', '').strip()
                if acct:
                    account_types[acct] = account_types.get(acct, 0) + 1
        bank_distribution = [{'name': n, 'count': c} for n, c in sorted(banks.items(), key=lambda x: x[1], reverse=True)]
        acct_distribution = [{'name': n, 'count': c} for n, c in sorted(account_types.items(), key=lambda x: x[1], reverse=True)]

    # Subsanación frequency by form type
    # A form under subsanación is one the reviewer unlocked (no longer marked complete)
    def _contar(model, **filtros):
        return _filter_postulaciones(model.objects, request, _VIA_POSTULACION).filter(**filtros).count()

    form2a_subsanaciones = _contar(Form2ASubmission, postulacion__estado=estados.REQUIERE_SUBSANACION,
                                   postulacion__form2a_completado=False)
    form2b_subsanaciones = _contar(Form2BSubmission, postulacion__estado=estados.REQUIERE_SUBSANACION,
                                   postulacion__form2b_completado=False)

    # Completion funnel: forms still being filled vs. forms already sent (in a postulación not yet evaluated)
    form2a_borradores = _contar(Form2ASubmission, postulacion__estado=estados.BORRADOR,
                                postulacion__form2a_completado=False)
    form2a_enviadas = _contar(Form2ASubmission, postulacion__estado__in=(estados.BORRADOR, estados.ENVIADA),
                              postulacion__form2a_completado=True)
    form2b_borradores = _contar(Form2BSubmission, postulacion__estado=estados.BORRADOR,
                                postulacion__form2b_completado=False)
    form2b_enviadas = _contar(Form2BSubmission, postulacion__estado__in=(estados.BORRADOR, estados.ENVIADA),
                              postulacion__form2b_completado=True)

    return Response({
        'top_institutions': top_institutions,
        'bank_distribution': bank_distribution,
        'account_type_distribution': acct_distribution,
        'subsanacion_by_form': {
            'form2a': form2a_subsanaciones,
            'form2b': form2b_subsanaciones,
        },
        'completion_funnel': {
            'form2a_borradores': form2a_borradores,
            'form2a_enviadas': form2a_enviadas,
            'form2b_borradores': form2b_borradores,
            'form2b_enviadas': form2b_enviadas,
        }
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_csv(request):
    """
    Export postulaciones as a CSV file.
    Optional query params: ?concurso=ID&estados=A,B&years=2026&fecha_desde=YYYY-MM-DD&fecha_hasta=YYYY-MM-DD
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    # Same filters as the dashboard, so the file matches what is on screen
    queryset = _filter_postulaciones(Postulacion.objects.select_related('usuario', 'concurso'), request)
    queryset = queryset.order_by('-fecha_creacion')

    # Build CSV response
    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="postulaciones_export.csv"'

    writer = csv.writer(response)
    writer.writerow([
        'ID', 'Folio', 'Concurso', 'Usuario Email', 'Usuario Nombre',
        'Institución', 'RUT Institución', 'Título del Proyecto', 'Monto Solicitado',
        'Estado', 'Form 2A Completado', 'Form 2B Completado',
        'Fecha Creación', 'Fecha Envío', 'Comentarios Admin'
    ])

    for p in queryset:
        nombre = ''
        if p.usuario:
            nombre = f"{p.usuario.primer_nombre or ''} {p.usuario.primer_apellido or ''}".strip()
            if not nombre:
                nombre = p.usuario.email

        writer.writerow([_celda(v) for v in [
            p.id,
            p.codigo_folio or '',
            p.concurso.nombre if p.concurso else '',
            p.usuario.email if p.usuario else '',
            nombre,
            p.nombre_institucion,
            p.rut_institucion,
            p.titulo_proyecto,
            p.monto_solicitado if p.monto_solicitado is not None else '',
            p.get_estado_display() if hasattr(p, 'get_estado_display') else p.estado,
            'Sí' if p.form2a_completado else 'No',
            'Sí' if p.form2b_completado else 'No',
            p.fecha_creacion.strftime('%Y-%m-%d %H:%M') if p.fecha_creacion else '',
            p.fecha_envio.strftime('%Y-%m-%d %H:%M') if p.fecha_envio else '',
            p.comentarios_admin or ''
        ]])

    logger.info(f"CSV export: {queryset.count()} postulaciones exported by {request.user.email}")
    return response


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_excel(request):
    """
    Export postulaciones as an Excel (XLSX) file with styled headers.
    Optional query params: ?concurso=ID&estados=A,B&years=2026&fecha_desde=YYYY-MM-DD&fecha_hasta=YYYY-MM-DD
    """
    if not _puede_ver_analitica(request.user):
        return Response(NO_AUTORIZADO, status=403)

    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    except ImportError:
        return Response({'error': 'openpyxl no instalado'}, status=500)

    # Same filters as the dashboard, so the file matches what is on screen
    queryset = _filter_postulaciones(Postulacion.objects.select_related('usuario', 'concurso'), request)
    queryset = queryset.order_by('-fecha_creacion')

    # Create workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Postulaciones"

    # Header styling
    header_font = Font(name='Calibri', bold=True, color='FFFFFF', size=11)
    header_fill = PatternFill(start_color='1F4E79', end_color='1F4E79', fill_type='solid')
    header_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    thin_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )

    headers = [
        'ID', 'Folio', 'Concurso', 'Tipo Concurso', 'Email Usuario',
        'Nombre Usuario', 'Institución', 'RUT Institución', 'Título del Proyecto', 'Monto Solicitado',
        'Estado', 'Form 2A', 'Form 2B',
        'Fecha Creación', 'Fecha Envío', 'Comentarios Admin'
    ]

    for col_num, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col_num, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_alignment
        cell.border = thin_border

    # Data rows
    data_alignment = Alignment(vertical='center', wrap_text=True)
    for row_num, p in enumerate(queryset, 2):
        nombre = ''
        if p.usuario:
            nombre = f"{p.usuario.primer_nombre or ''} {p.usuario.primer_apellido or ''}".strip()
            if not nombre:
                nombre = p.usuario.email

        row_data = [
            p.id,
            getattr(p, 'codigo_folio', '') or '',
            p.concurso.nombre if p.concurso else '',
            getattr(p.concurso, 'tipo', '') if p.concurso else '',
            p.usuario.email if p.usuario else '',
            nombre,
            p.nombre_institucion,
            p.rut_institucion,
            p.titulo_proyecto,
            p.monto_solicitado,
            p.get_estado_display() if hasattr(p, 'get_estado_display') else p.estado,
            'Sí' if p.form2a_completado else 'No',
            'Sí' if p.form2b_completado else 'No',
            p.fecha_creacion.strftime('%Y-%m-%d %H:%M') if p.fecha_creacion else '',
            p.fecha_envio.strftime('%Y-%m-%d %H:%M') if p.fecha_envio else '',
            p.comentarios_admin or ''
        ]

        for col_num, value in enumerate(row_data, 1):
            cell = ws.cell(row=row_num, column=col_num, value=_celda(value))
            cell.alignment = data_alignment
            cell.border = thin_border

    # Auto-width columns
    for col in ws.columns:
        max_length = 0
        col_letter = col[0].column_letter
        for cell in col:
            try:
                if cell.value:
                    max_length = max(max_length, len(str(cell.value)))
            except Exception:
                pass
        ws.column_dimensions[col_letter].width = min(max_length + 4, 40)

    # Freeze header row
    ws.freeze_panes = 'A2'

    # Build response
    from io import BytesIO
    output = BytesIO()
    wb.save(output)
    output.seek(0)

    response = HttpResponse(
        output.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    response['Content-Disposition'] = 'attachment; filename="postulaciones_reporte.xlsx"'

    logger.info(f"Excel export: {queryset.count()} postulaciones exported by {request.user.email}")
    return response
