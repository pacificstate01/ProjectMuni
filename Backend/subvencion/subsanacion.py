"""
Field-level locking for forms under subsanación.

When a reviewer requests corrections, the flagged fields are stored in
Postulacion.observaciones_campos as { form_key: { paso: { field: {...} } } }.
While the postulación is in 'requiere_subsanacion', the applicant may only change those
fields; every other value is kept from the database.

A flagged field also covers its companion keys: flagging "rut" allows
"rut_body" and "rut_dv"; flagging "correo" allows "correo_confirmacion".
"""

FORM_PASOS = {
    'form2a': ['paso1', 'paso2', 'paso3', 'paso4', 'paso5', 'paso6'],
    'form2b': ['paso1', 'paso2', 'paso3', 'paso4', 'paso5', 'paso6', 'paso7'],
}


# Keys the frontend rewrites together with a field but that don't share its
# prefix (derived values and uploaded files), as key prefixes.
COMPANIONS = {
    'programa_caja': ['numero_cuotas'],
    'presupuesto': ['cotizaciones', 'cotizacion_cat'],
    'justificacionServicios': ['servicios_file_'],
    'justificacionRemuneraciones': ['remuneraciones_file_'],
    'incluyeServiciosHonorarios': [
        'justificacionServicios', 'justificacionRemuneraciones', 'servicios_file_', 'remuneraciones_file_',
    ],
}


def campo_permitido(campos_paso, key):
    """True if `key` is a flagged field or a companion of one."""
    return any(
        key == f or key.startswith(f + '_') or any(key.startswith(p) for p in COMPANIONS.get(f, []))
        for f in campos_paso
    )


def _observados(postulacion, form_key):
    from backend import estados

    if postulacion is None or postulacion.estado != estados.REQUIERE_SUBSANACION:
        return None
    return (postulacion.observaciones_campos or {}).get(form_key) or None


def get_campos_observados(form_instance, form_key):
    """
    Returns { paso: { field: {...} } } when the form is under field-level
    subsanación, or None when the applicant is not restricted to specific fields.
    """
    return _observados(form_instance.postulacion, form_key)


def campo_editable(postulacion, form_key):
    """
    A function (paso, campo) -> bool: whether the applicant can change that field
    now. Every field outside field-level subsanación; under it, only the flagged
    fields and their companions. Rules added after forms were already being sent
    skip the other fields: a value sent before can't be fixed in a locked field.
    """
    campos = _observados(postulacion, form_key)
    if not campos:
        return lambda paso, campo: True
    return lambda paso, campo: campo_permitido(campos.get(paso) or {}, campo)


def aplicar_bloqueo(instance, validated_data, campos_observados):
    """
    Rewrites each pasoN_data in `validated_data` so only flagged fields take
    the submitted value; everything else keeps the stored value.
    """
    for data_key in [k for k in validated_data if k.startswith('paso') and k.endswith('_data')]:
        paso = data_key[:-len('_data')]
        stored = dict(getattr(instance, data_key) or {})
        submitted = validated_data[data_key] or {}
        campos_paso = campos_observados.get(paso) or {}
        for key, value in submitted.items():
            if campo_permitido(campos_paso, key):
                stored[key] = value
        validated_data[data_key] = stored
    return validated_data


def snapshot_campo(paso_data, field):
    """Stored value of a field and its companion keys, used to show before/after to the reviewer."""
    return {k: v for k, v in (paso_data or {}).items() if k == field or k.startswith(field + '_')}

def fue_corregido(paso_data, field, detalle):
    """True if the applicant already saved a value different from the one the reviewer flagged."""
    anterior = (detalle or {}).get('valor_anterior')
    return anterior is not None and snapshot_campo(paso_data, field) != anterior
