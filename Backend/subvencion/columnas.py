"""
Values promoted from the forms' JSON to Postulacion columns, so searches,
filters and reports never query the JSON. Synced by the form save service
(FormularioSerializerBase) on every save; there are no database triggers.

    F-2.A paso1.rut          -> Postulacion.rut_institucion (normalized: 76354771-K)
    F-2.A paso1.institucion  -> Postulacion.nombre_institucion
    F-2.A paso4.monto_total  -> Postulacion.monto_solicitado (pesos)
    F-2.B paso1.titulo       -> Postulacion.titulo_proyecto
"""
import re

from . import reglas


def normalizar_rut(valor):
    """'76.354.771-k' -> '76354771-K'; keeps partial values as typed (without dots)."""
    limpio = re.sub(r'[^0-9kK-]', '', str(valor or '')).upper()
    if limpio and '-' not in limpio and len(limpio) > 1:
        limpio = f'{limpio[:-1]}-{limpio[-1]}'
    return limpio[:12]


def valores(form_key, form):
    if form_key == 'form2a':
        paso1 = form.paso1_data or {}
        return {
            'rut_institucion': normalizar_rut(paso1.get('rut')),
            'nombre_institucion': str(paso1.get('institucion') or '').strip()[:255],
            'monto_solicitado': reglas.monto_solicitado(form.paso4_data) or None,
        }
    return {'titulo_proyecto': str((form.paso1_data or {}).get('titulo') or '').strip()[:300]}


def sincronizar(postulacion, form_key, form):
    """Copies the promoted values of `form` into its postulación (saves only what changed)."""
    cambios = {campo: valor for campo, valor in valores(form_key, form).items()
               if getattr(postulacion, campo) != valor}
    if cambios:
        for campo, valor in cambios.items():
            setattr(postulacion, campo, valor)
        postulacion.save(update_fields=[*cambios, 'fecha_actualizacion'])
    return cambios
