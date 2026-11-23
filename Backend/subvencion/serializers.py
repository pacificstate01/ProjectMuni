import typing
from rest_framework import serializers
from .models import Form2ASubmission, Form2BSubmission, DocumentoAdjunto
from backend.models import Concurso
from backend import estados
from . import subsanacion, archivos, reglas

class DocumentoAdjuntoSerializer(serializers.ModelSerializer):
    archivo_url = serializers.SerializerMethodField()
    tamano_mb = serializers.SerializerMethodField()

    class Meta:
        model = DocumentoAdjunto
        fields = ['id', 'postulacion', 'archivo', 'archivo_url', 'nombre_campo', 'fecha_subida', 'tamano_bytes', 'tamano_mb']
        read_only_fields = ['id', 'fecha_subida', 'tamano_bytes', 'archivo_url']

    def get_archivo_url(self, obj):
        request = self.context.get('request')
        if obj.archivo and hasattr(obj.archivo, 'url'):
            if request is not None:
                return request.build_absolute_uri(obj.archivo.url)
            return obj.archivo.url
        return None

    def get_tamano_mb(self, obj):
        if obj.tamano_bytes:
            return round(obj.tamano_bytes / (1024 * 1024), 2)
        return None

    def validate_archivo(self, value):
        # Limit to 5MB
        limit_mb = 5
        if value.size > limit_mb * 1024 * 1024:
            raise serializers.ValidationError(f"El archivo es demasiado grande. El límite es de {limit_mb}MB.")
        
        # Limit extensions
        valid_extensions = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx']
        ext = value.name.split('.')[-1].lower()
        if ext not in valid_extensions:
            raise serializers.ValidationError(f"Extensión no permitida. Formatos válidos: {', '.join(valid_extensions)}")
            
        return value



class UpsertFormSerializerMixin:
    """
    Shared create-or-update logic for Form2A/Form2B serializers.
    Subclasses must define `form_model` pointing to their model class.
    """
    form_model: typing.Any = None  # Override in subclass
    form_key: str = ''  # 'form2a' / 'form2b', key inside Postulacion.observaciones_campos
    context: dict  # Type hint for the IDE/Pyright

    def _restringir_a_campos_observados(self, instance, validated_data):
        """During subsanación the applicant can only change the fields the reviewer flagged."""
        campos = subsanacion.get_campos_observados(instance, self.form_key)
        if campos:
            subsanacion.aplicar_bloqueo(instance, validated_data, campos)
        return validated_data

    def get_campos_observados(self, obj):
        """Flagged fields and reasons, only for the form owner while under subsanación."""
        request = self.context.get('request')
        if not request or request.user.id != obj.user_id:
            return None
        campos = subsanacion.get_campos_observados(obj, self.form_key)
        if not campos:
            return None
        return {
            paso: {field: {'motivo': (detalle or {}).get('motivo', '')} for field, detalle in fields.items()}
            for paso, fields in campos.items()
        }

    def _validar_periodo(self, concurso, form):
        """
        Applicants can fill forms only while the concurso is open. After the close
        date they can only edit a form the reviewer unlocked, within the subsanación deadline.
        """
        from backend.models import Postulacion

        if form is not None and form.estado == estados.REQUIERE_SUBSANACION:
            postulacion = Postulacion.objects.filter(usuario_id=form.user_id, concurso_id=form.concurso_id).first()
            if not postulacion or postulacion.estado != estados.REQUIERE_SUBSANACION:
                raise serializers.ValidationError({"detail": "Este formulario ya no se puede modificar."})
            if postulacion.subsanacion_expirada:
                raise serializers.ValidationError({
                    "detail": f"El plazo de {Postulacion.DIAS_LIMITE_SUBSANACION} días para subsanar ya venció."
                })
            return
        if concurso is None or not concurso.recibe_postulaciones:
            raise serializers.ValidationError({"detail": "El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo)."})

    def _normalizar_archivos(self, validated_data, user_id, concurso_id):
        prefix = archivos.prefijo(self.form_key, concurso_id, user_id)
        for key in validated_data:
            if key.startswith('paso') and key.endswith('_data'):
                validated_data[key] = archivos.normalizar(validated_data[key], prefix)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        prefix = archivos.prefijo(self.form_key, instance.concurso_id, instance.user_id)
        request = self.context.get('request')
        for key in data:
            if key.startswith('paso') and key.endswith('_data'):
                data[key] = archivos.firmar(data[key], prefix, request)
        return data

    def update(self, instance, validated_data):
        # The concurso of an existing form can't be changed
        validated_data.pop('concurso', None)
        self._validar_periodo(instance.concurso, instance)
        self._normalizar_archivos(validated_data, instance.user_id, instance.concurso_id)
        self._restringir_a_campos_observados(instance, validated_data)
        return super().update(instance, validated_data)

    def get_user_name(self, obj):
        """Build full name from CustomUser's primer_nombre/primer_apellido fields."""
        if obj.user:
            nombre = obj.user.primer_nombre or ''
            apellido = obj.user.primer_apellido or ''
            full = f"{nombre} {apellido}".strip()
            return full if full else obj.user.email
        return 'Usuario Desconocido'

    def create(self, validated_data):
        request = self.context.get('request')

        if request and request.user.is_authenticated:
            validated_data['user'] = request.user
        
        if 'concurso' not in validated_data and request:
            concurso_id = request.data.get('concurso')
            if concurso_id:
                try:
                    validated_data['concurso'] = Concurso.objects.get(id=concurso_id)
                except Concurso.DoesNotExist:
                    raise serializers.ValidationError({"concurso": "Concurso no encontrado"})
        
        if 'concurso' in validated_data and 'user' in validated_data:
            existing = self.form_model.objects.filter(
                user=validated_data['user'],
                concurso=validated_data['concurso']
            ).first()
            
            if existing:
                # Security Check: Prevent modification of submitted forms
                if existing.estado not in estados.EDITABLES:
                    raise serializers.ValidationError({"detail": "Este formulario ya ha sido enviado y no puede ser modificado."})

                self._validar_periodo(existing.concurso, existing)
                self._normalizar_archivos(validated_data, existing.user_id, existing.concurso_id)
                self._restringir_a_campos_observados(existing, validated_data)
                for key, value in validated_data.items():
                    setattr(existing, key, value)
                existing.save()
                return existing
        
        self._validar_periodo(validated_data.get('concurso'), None)
        self._normalizar_archivos(validated_data, validated_data['user'].id, validated_data['concurso'].id)
        return super().create(validated_data)


class Form2ASubmissionSerializer(UpsertFormSerializerMixin, serializers.ModelSerializer):
    form_model = Form2ASubmission
    form_key = 'form2a'

    campos_observados = serializers.SerializerMethodField()
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    
    concurso_nombre = serializers.CharField(source='concurso.nombre', read_only=True)

    concurso_estado = serializers.CharField(source='concurso.estado', read_only=True)
    concurso_fecha_cierre = serializers.DateTimeField(source='concurso.fecha_cierre', read_only=True)

    class Meta:
        model = Form2ASubmission
        fields = '__all__'
        read_only_fields = ('user', 'fecha_creacion', 'fecha_actualizacion', 'evaluado_por', 'fecha_evaluacion', 'comentarios_evaluacion')
    
    def validate(self, attrs):
        """Server-side validation: state transition + ensure data exists for each step on final submission."""
        # --- State Transition Guard ---
        POSTULANTE_ALLOWED_STATES = {estados.BORRADOR, estados.ENVIADA}
        estado = attrs.get('estado', estados.BORRADOR)
        if estado not in POSTULANTE_ALLOWED_STATES:
            raise serializers.ValidationError({
                'estado': f'No tiene permisos para establecer el estado "{estado}".'
            })

        if estado == estados.ENVIADA:
            required_steps = {
                'paso1_data': ['institucion', 'numero_decreto', 'rut'],
                'paso2_data': ['nombre', 'rut'],
                'paso3_data': ['areas_destino'],
                'paso4_data': ['monto_total', 'plazo_maximo'],
                'paso5_data': [], # historial is conditional, handled by frontend primarily, but we check if dict exists
                'paso6_data': []  # files validation is complex on backend, just check dict exists
            }
            
            missing_steps = []
            for step, required_keys in required_steps.items():
                step_data = attrs.get(step)
                # Check if the step data exists and is a dictionary
                if not step_data or not isinstance(step_data, dict):
                    missing_steps.append(step.replace('_data', ''))
                    continue
                
                # Check for critical required keys within the step data
                for key in required_keys:
                    val = step_data.get(key)
                    if val is None or str(val).strip() == '' or (isinstance(val, list) and len(val) == 0):
                        missing_steps.append(f"{step.replace('_data', '')} (falta {key})")
                        break # Only report the step once

            if missing_steps:
                raise serializers.ValidationError({
                    'detail': f"Los siguientes pasos están incompletos o vacíos: {', '.join(missing_steps)}"
                })

            request = self.context.get('request')
            archivos_nuevos = set(request.FILES.keys()) if request else set()
            errores = reglas.errores_form2a(attrs, archivos_nuevos)

            # If the F-2.B is already locked, its budget can no longer change, so
            # the requested amount here must match it or the pair becomes unfixable.
            form2b = _form_hermano(self, attrs, Form2BSubmission)
            if form2b and form2b.estado not in estados.EDITABLES:
                error_montos = reglas.error_coincidencia_montos(attrs.get('paso4_data'), form2b.paso7_data)
                if error_montos:
                    errores.append(f'Paso 4: {error_montos}')
            if errores:
                raise serializers.ValidationError({'detail': ' '.join(errores)})
        return attrs


class Form2BSubmissionSerializer(UpsertFormSerializerMixin, serializers.ModelSerializer):
    form_model = Form2BSubmission
    form_key = 'form2b'

    campos_observados = serializers.SerializerMethodField()
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    
    concurso_nombre = serializers.CharField(source='concurso.nombre', read_only=True)

    concurso_estado = serializers.CharField(source='concurso.estado', read_only=True)
    concurso_fecha_cierre = serializers.DateTimeField(source='concurso.fecha_cierre', read_only=True)

    class Meta:
        model = Form2BSubmission
        fields = '__all__'
        read_only_fields = ('user', 'fecha_creacion', 'fecha_actualizacion', 'evaluado_por', 'fecha_evaluacion', 'comentarios_evaluacion')
    
    def validate(self, attrs):
        """Server-side validation: state transition + ensure data exists for each step on final submission."""
        # --- State Transition Guard ---
        POSTULANTE_ALLOWED_STATES = {estados.BORRADOR, estados.ENVIADA}
        estado = attrs.get('estado', estados.BORRADOR)
        if estado not in POSTULANTE_ALLOWED_STATES:
            raise serializers.ValidationError({
                'estado': f'No tiene permisos para establecer el estado "{estado}".'
            })

        if estado == estados.ENVIADA:
            required_steps = {
                # Keys as stored by the Formulario2B1..7 steps
                'paso1_data': ['titulo', 'pregunta1', 'pregunta2', 'pregunta3', 'pregunta4'],
                'paso2_data': ['objetivoGeneral', 'objetivosEspecificos'],
                'paso3_data': ['numeroBeneficiariosDirectos', 'caracteristicasBeneficiariosDirectos',
                               'numeroBeneficiariosIndirectos', 'caracteristicasBeneficiariosIndirectos'],
                'paso4_data': ['criteriosSeleccionados'],
                'paso5_data': ['actividades'],
                'paso6_data': ['resultados'],
                'paso7_data': ['presupuesto']
            }
            
            missing_steps = []
            for step, required_keys in required_steps.items():
                step_data = attrs.get(step)
                if not step_data or not isinstance(step_data, dict):
                    missing_steps.append(step.replace('_data', ''))
                    continue
                
                for key in required_keys:
                    val = step_data.get(key)
                    if val is None or str(val).strip() == '' or (isinstance(val, list) and len(val) == 0):
                        missing_steps.append(f"{step.replace('_data', '')} (falta {key})")
                        break

            if missing_steps:
                raise serializers.ValidationError({
                    'detail': f"Los siguientes pasos están incompletos o vacíos: {', '.join(missing_steps)}"
                })

            request = self.context.get('request')
            archivos_nuevos = set(request.FILES.keys()) if request else set()
            form2a = _form_hermano(self, attrs, Form2ASubmission)
            errores = reglas.errores_form2b(
                attrs.get('paso7_data'), form2a.paso4_data if form2a else None, archivos_nuevos,
            )
            if errores:
                raise serializers.ValidationError({'detail': ' '.join(errores)})
        return attrs


def _form_hermano(serializer, attrs, model):
    """The applicant's other form (2A <-> 2B) for the same concurso, or None."""
    request = serializer.context.get('request')
    concurso = attrs.get('concurso') or getattr(serializer.instance, 'concurso', None)
    if concurso is None and request is not None:
        concurso = request.data.get('concurso')
    user = getattr(serializer.instance, 'user', None) or (request.user if request else None)
    if concurso is None or user is None or not getattr(user, 'is_authenticated', False):
        return None
    return model.objects.filter(user=user, concurso=concurso).first()