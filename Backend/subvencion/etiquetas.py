"""
Names of the F-2.A / F-2.B steps and fields as the applicant saw them in the
forms, for the emails (the subsanación email lists the fields to correct by
these names, not by their JSON keys).

Mirror of the frontend's src/constants/camposFormularios.js: when a label
changes there, change it here too (the same convention as backend/estados.py
and src/constants/estados.js). A test checks that every field of the JSON
Schemas has a label.
"""
import re

NOMBRES_FORMULARIOS = {'form2a': 'F-2.A', 'form2b': 'F-2.B'}

TITULOS_PASOS = {
    'form2a': {
        'paso1': 'I. Identificación de la institución',
        'paso2': 'II. Representante legal',
        'paso3': 'III. Área de destino de la subvención',
        'paso4': 'IV. Monto y cuotas de la subvención',
        'paso5': 'V. Reseña histórica en otros programas o proyectos',
        'paso6': 'VI. Domicilio y antecedentes adjuntos',
    },
    'form2b': {
        'paso1': '1. Programa o proyecto',
        'paso2': '2. Objetivos del proyecto',
        'paso3': '3. Público objetivo',
        'paso4': '4 y 5. Sede y criterios de selección',
        'paso5': '6 y 7. Plan de acción y plan de difusión',
        'paso6': '8. Medición de logro',
        'paso7': '9. Presupuesto y anexos',
    },
}

DOCUMENTOS_2A = {
    'doc1': '1. Fotocopia del RUT de la organización',
    'doc2': '2. Fotocopia de la cédula de identidad del representante legal',
    'doc3': '3. Documento que acredita el domicilio de la organización',
    'doc14': '4. Certificado de vigencia de la personalidad jurídica y de la directiva',
    'doc4': '5. Certificado de inscripción en el Registro de Personas Jurídicas',
    'doc5': '6. Documento que acredita haber presentado rendiciones',
    'doc6': '7. Constancia de publicación en un sitio electrónico',
    'doc7': '8. Copia de instrumento bancario o financiero',
    'doc8': '9. Copia de los estatutos de la organización',
    'doc13': '10. Antecedentes varios',
}

# Field names per form and step; ETIQUETAS_COMUNES covers the rest
ETIQUETAS = {
    'form2a': {
        'paso1': {
            'institucion': 'Nombre de la institución',
            'numero_decreto': 'N° del decreto o resolución de personalidad jurídica',
            'entidad_decreto': 'Entidad que otorga el decreto',
            'entidad_decreto_otro': 'Otra entidad',
            'fecha_decreto': 'Fecha del decreto',
            'rut': 'RUT de la institución',
            'domicilio': 'Domicilio',
            'telefono': 'Teléfono',
            'correo': 'Correo electrónico',
            'banco': 'Banco',
            'banco_otro': 'Otro banco',
            'tipo_cuenta': 'Tipo de cuenta',
            'numero_cuenta': 'N° de cuenta',
            'objetivos': 'Objetivos estatutarios relacionados con el proyecto',
            'directiva': 'Directiva',
            'certificado_numero': 'N° de folio del certificado de vigencia',
            'certificado_fecha': 'Fecha del certificado de vigencia',
            'certificado_institucion': 'Institución que emite el certificado',
        },
        'paso2': {
            'nombre': 'Nombre del representante legal',
            'rut': 'RUT del representante legal',
            'documento_representacion': 'Documento que acredita la representación',
            'domicilio': 'Domicilio',
            'comuna': 'Comuna',
            'telefono': 'Teléfono',
            'correo': 'Correo electrónico',
        },
        'paso3': {
            'areas_destino': 'Áreas de destino',
            'colaboracion_municipal': 'Cómo colabora con la gestión municipal',
        },
        'paso4': {
            'monto_total': 'Monto total solicitado',
            'numero_cuotas': 'Número de cuotas',
            'programa_caja': 'Programa de caja (monto por mes)',
            'plazo_maximo': 'Plazo máximo de rendición',
        },
        'paso5': {
            'haParticipado': '¿Ha participado antes en programas o proyectos?',
            'historial_proyectos': 'Proyectos o programas anteriores',
        },
        'paso6': {
            'no_residente': '¿La institución no tiene domicilio en la comuna?',
            'comuna_actual': 'Comuna actual',
            'domicilio_actual': 'Domicilio actual',
            'no_residente_info': 'Justificación',
            'documentos': 'Antecedentes adjuntos',
            **DOCUMENTOS_2A,
        },
    },
    'form2b': {
        'paso1': {
            'titulo': 'Título del proyecto',
            'pregunta1': '¿Cuál es o son los problemas que busca resolver a través de su proyecto?',
            'pregunta2': '¿De qué forma el problema afecta al público objetivo?',
            'pregunta3': '¿Por qué resulta importante ejecutar el proyecto para abordar el problema?',
            'pregunta4': '¿Qué ocurre si no se implementa?',
            'informacionRelevante': 'Información relevante para entender el problema',
        },
        'paso2': {
            'objetivoGeneral': 'Objetivo general',
            'objetivosEspecificos': 'Objetivos específicos',
        },
        'paso3': {
            'numeroBeneficiariosDirectos': 'N° de beneficiarios directos',
            'caracteristicasBeneficiariosDirectos': 'Características de los beneficiarios directos',
            'numeroBeneficiariosIndirectos': 'N° de beneficiarios indirectos',
            'caracteristicasBeneficiariosIndirectos': 'Características de los beneficiarios indirectos',
        },
        'paso4': {
            'organizacionSinSede': 'Si la organización no tiene sede en Arica',
            'criteriosSeleccionados': 'Criterios de selección',
            'definicionDiagnostico': 'Originalidad e innovación: definición y diagnóstico',
            'accionesInclusion': 'Acciones de inclusión',
            'accionGenero': 'Acción con enfoque de género',
            'accionesAmbiental': 'Impacto ambiental',
        },
        'paso5': {
            'actividades': 'Plan de acción (actividades)',
            'planDifusion': 'Plan de difusión',
        },
        'paso6': {
            'resultados': 'Resultados esperados',
        },
        'paso7': {
            'presupuesto': 'Presupuesto',
            'cotizaciones': 'Cotizaciones',
            'incluyeServiciosHonorarios': '¿Incluye servicios a honorarios?',
            'justificacionServicios': 'Justificación de servicios',
            'justificacionRemuneraciones': 'Justificación de remuneraciones',
        },
    },
}

ETIQUETAS_COMUNES = {
    'domicilio': 'Domicilio',
    'comuna': 'Comuna',
    'telefono': 'Teléfono',
    'correo': 'Correo electrónico',
    'banco': 'Banco',
    # Inside lists and groups
    'cargo': 'Cargo',
    'nombre': 'Nombre',
    'cedula': 'RUT',
    'year': 'Año',
    'project': 'Proyecto o programa',
    'financing': 'Origen del financiamiento',
    'amount': 'Monto del aporte',
    'delivery_date': 'Fecha de entrega del aporte',
    'submission_date': 'Fecha de presentación de la rendición',
    'website': 'Sitio web de la rendición',
    'actividad': 'Actividad',
    'fechaInicio': 'Inicio',
    'fechaTermino': 'Término',
    'responsable': 'Responsable',
    'antecedente': 'Antecedente',
    'registroFotografico': 'Registro fotográfico',
    'mediosDifusion': 'Medios de difusión',
    'hitoComunicacional': 'Hito comunicacional',
    'resultado': 'Resultado',
    'nivelExito': 'Nivel de éxito (%)',
    'mediosVerificacion': 'Medios de verificación',
    'detalle': 'Detalle',
    'cantidad': 'Cantidad',
    'precioUnitario': 'Precio unitario',
    'valorTotal': 'Total',
    'descripcion': 'Descripción',
    'archivos': 'Archivos adjuntos',
    'accion': 'Acción',
    'accion1': 'Acción 1',
    'accion2': 'Acción 2',
    'medida': 'Medida',
}

# Keys the forms store only as helpers or duplicates (RUT split in body and
# check digit, email confirmation...): they never have a label of their own
OCULTOS = frozenset({'concurso_id', 'rut_body', 'rut_dv', 'cedula_body', 'cedula_dv', 'correo_confirmacion',
                     'isAdded', 'justificacion'})

_ARCHIVO_HONORARIOS = re.compile(r'(servicios|remuneraciones)_file_(\d+)')


def titulo_paso(form_key, paso):
    return TITULOS_PASOS.get(form_key, {}).get(paso) or str(paso).replace('paso', 'Paso ')


def _humanizar(clave):
    texto = re.sub(r'([a-z])([A-Z])', r'\1 \2', clave.replace('_', ' ')).lower()
    return texto[:1].upper() + texto[1:]


def etiqueta_campo(form_key, paso, campo):
    """Label of a field as the form shows it, e.g. ('form2a', 'paso6', 'doc13') -> '10. Antecedentes varios'."""
    campo = str(campo)
    archivo = _ARCHIVO_HONORARIOS.fullmatch(campo)
    if archivo:
        return f'Archivo de {archivo[1]} {int(archivo[2]) + 1}'
    return (ETIQUETAS.get(form_key, {}).get(paso, {}).get(campo)
            or ETIQUETAS_COMUNES.get(campo)
            or _humanizar(campo))
