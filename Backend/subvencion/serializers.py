from django.db import transaction
from rest_framework import serializers
from .models import Form2ASubmission, Form2BSubmission, DocumentoAdjunto
from backend.models import Concurso, Postulacion
from backend import estados
from . import subsanacion, archivos, reglas, esquemas, columnas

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



class FormularioSerializerBase(serializers.ModelSerializer):
    """
    Shared create-or-update logic for the Form 2A / 2B of a postulación.

    The request keeps its historical shape: `concurso` plus `estado`, where
    `estado` is the applicant's INTENT for this save: borrador (keep editing) or
    enviada (mark this form complete). The form has no state of its own; the
    postulación (located or created in borrador) holds it.
    """
    form_key = ''  # 'form2a' / 'form2b'
    otro_form_key = ''
    INTENCIONES = [(estados.BORRADOR, 'Guardar borrador'), (estados.ENVIADA, 'Marcar como enviado')]

    concurso = serializers.PrimaryKeyRelatedField(queryset=Concurso.objects.all(), write_only=True, required=False)
    estado = serializers.ChoiceField(choices=INTENCIONES, write_only=True, required=False, default=estados.BORRADOR)

    campos_observados = serializers.SerializerMethodField()
    user_email = serializers.EmailField(source='postulacion.usuario.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    concurso_nombre = serializers.CharField(source='postulacion.concurso.nombre', read_only=True)
    concurso_estado = serializers.CharField(source='postulacion.concurso.estado', read_only=True)
    concurso_fecha_cierre = serializers.DateTimeField(source='postulacion.concurso.fecha_cierre', read_only=True)
    postulacion_estado = serializers.CharField(source='postulacion.estado', read_only=True)
    completado = serializers.SerializerMethodField()
    editable = serializers.SerializerMethodField()

    class Meta:
        read_only_fields = ('postulacion', 'schema_version', 'fecha_creacion', 'fecha_actualizacion')

    # --- read side ---
    def get_completado(self, obj):
        return obj.postulacion.formulario_completado(self.form_key)

    def get_editable(self, obj):
        return obj.postulacion.formulario_editable(self.form_key)

    def get_user_name(self, obj):
        user = obj.postulacion.usuario
        full = f"{user.primer_nombre or ''} {user.primer_apellido or ''}".strip()
        return full or user.email

    def get_campos_observados(self, obj):
        """Flagged fields and reasons, only for the form owner while under subsanación."""
        request = self.context.get('request')
        if not request or request.user.id != obj.postulacion.usuario_id:
            return None
        campos = subsanacion.get_campos_observados(obj, self.form_key)
        if not campos:
            return None
        return {
            paso: {
                field: {
                    'motivo': (detalle or {}).get('motivo', ''),
                    'corregido': subsanacion.fue_corregido(getattr(obj, f'{paso}_data', None), field, detalle),
                }
                for field, detalle in fields.items()
            }
            for paso, fields in campos.items()
        }

    def to_representation(self, instance):
        data = super().to_representation(instance)
        postulacion = instance.postulacion
        data['concurso'] = postulacion.concurso_id
        prefix = archivos.prefijo(self.form_key, postulacion.concurso_id, postulacion.usuario_id)
        request = self.context.get('request')
        for key in data:
            if key.startswith('paso') and key.endswith('_data'):
                data[key] = archivos.firmar(data[key], prefix, request)
        return data

    # --- helpers ---
    def _postulacion_existente(self, attrs):
        if self.instance is not None:
            return self.instance.postulacion
        request = self.context.get('request')
        concurso = attrs.get('concurso')
        if request is None or concurso is None:
            return None
        return Postulacion.objects.filter(usuario=request.user, concurso=concurso).first()

    def _validar_edicion(self, postulacion):
        """Editable only in borrador / requiere_subsanación, and in subsanación only the unlocked forms."""
        if not postulacion.formulario_editable(self.form_key):
            raise serializers.ValidationError({"detail": "Este formulario ya ha sido enviado y no puede ser modificado."})
        if postulacion.estado == estados.REQUIERE_SUBSANACION:
            if postulacion.subsanacion_expirada:
                raise serializers.ValidationError({
                    "detail": f"El plazo de {Postulacion.DIAS_LIMITE_SUBSANACION} días para subsanar ya venció."
                })
            return
        if not postulacion.concurso.recibe_postulaciones:
            raise serializers.ValidationError(
                {"detail": "El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo)."})

    def _preparar_datos(self, postulacion, form, validated_data):
        prefix = archivos.prefijo(self.form_key, postulacion.concurso_id, postulacion.usuario_id)
        for key in validated_data:
            if key.startswith('paso') and key.endswith('_data'):
                validated_data[key] = archivos.normalizar(validated_data[key], prefix)
        if form is not None:
            campos = subsanacion.get_campos_observados(form, self.form_key)
            if campos:
                subsanacion.aplicar_bloqueo(form, validated_data, campos)
        return validated_data

    def _aplicar_intencion(self, postulacion, intencion):
        if intencion == estados.ENVIADA:
            postulacion.marcar_formulario(self.form_key, True)
            postulacion.save(update_fields=[
                f'{self.form_key}_completado', f'{self.form_key}_fecha_completado', 'fecha_actualizacion',
            ])

    # --- write side ---
    def create(self, validated_data):
        """Upsert: locates (or starts) the applicant's postulación and saves this form in it."""
        request = self.context['request']
        intencion = validated_data.pop('estado', estados.BORRADOR)
        concurso = validated_data.pop('concurso', None)
        if concurso is None:
            raise serializers.ValidationError({'concurso': 'Debe indicar el concurso.'})

        with transaction.atomic():
            postulacion = (
                Postulacion.objects.select_for_update()
                .filter(usuario=request.user, concurso=concurso).first()
            )
            if postulacion is None:
                if not concurso.recibe_postulaciones:
                    raise serializers.ValidationError(
                        {"detail": "El concurso no está recibiendo postulaciones (está cerrado o fuera de plazo)."})
                postulacion, _ = Postulacion.iniciar(request.user, concurso)

            self._validar_edicion(postulacion)
            form = postulacion.formulario(self.form_key)
            validated_data = self._preparar_datos(postulacion, form, validated_data)
            if form is None:
                form = self.Meta.model.objects.create(
                    postulacion=postulacion, schema_version=esquemas.SCHEMA_VERSION_ACTUAL, **validated_data)
            else:
                for key, value in validated_data.items():
                    setattr(form, key, value)
                form.save()
            columnas.sincronizar(postulacion, self.form_key, form)
            self._aplicar_intencion(postulacion, intencion)
        return form

    def update(self, instance, validated_data):
        intencion = validated_data.pop('estado', estados.BORRADOR)
        validated_data.pop('concurso', None)  # a form can't move to another concurso
        with transaction.atomic():
            postulacion = Postulacion.objects.select_for_update().get(pk=instance.postulacion_id)
            instance.postulacion = postulacion
            self._validar_edicion(postulacion)
            validated_data = self._preparar_datos(postulacion, instance, validated_data)
            instance = super().update(instance, validated_data)
            columnas.sincronizar(postulacion, self.form_key, instance)
            self._aplicar_intencion(postulacion, intencion)
        return instance

    # --- validation ---
    def validate(self, attrs):
        """
        Every save validates the submitted steps against their JSON Schema (types,
        catalogs, lengths, no unknown keys). When the applicant marks the form as
        sent, mandatory fields and the business rules are checked too.
        """
        if self.instance is None and attrs.get('concurso') is None:
            raise serializers.ValidationError({'concurso': 'Debe indicar el concurso.'})
        completo = attrs.get('estado', estados.BORRADOR) == estados.ENVIADA
        version = self.instance.schema_version if self.instance is not None else esquemas.SCHEMA_VERSION_ACTUAL
        errores = esquemas.errores_formulario(self.form_key, attrs, completo=completo, version=version)
        if errores:
            raise serializers.ValidationError({'detail': esquemas.resumen(errores), 'campos': errores})
        if completo:
            request = self.context.get('request')
            archivos_nuevos = set(request.FILES.keys()) if request else set()
            errores_regla = self.errores_negocio(attrs, archivos_nuevos, self._postulacion_existente(attrs))
            if errores_regla:
                raise serializers.ValidationError({'detail': ' '.join(errores_regla)})
        return attrs

    def errores_negocio(self, attrs, archivos_nuevos, postulacion):
        return []


class Form2ASubmissionSerializer(FormularioSerializerBase):
    form_key = 'form2a'
    otro_form_key = 'form2b'
    class Meta(FormularioSerializerBase.Meta):
        model = Form2ASubmission
        fields = '__all__'

    def validate(self, attrs):
        # Phones are stored as the 8 digits after "+56 9", whatever the format sent
        return super().validate(reglas.normalizar_telefonos_form2a(attrs))

    def errores_negocio(self, attrs, archivos_nuevos, postulacion):
        errores = reglas.errores_form2a(attrs, archivos_nuevos)
        # If the F-2.B is already complete (locked), its budget can no longer change,
        # so the requested amount here must match it or the pair becomes unfixable.
        if postulacion is not None and postulacion.formulario_completado(self.otro_form_key):
            form2b = postulacion.formulario(self.otro_form_key)
            if form2b is not None:
                error_montos = reglas.error_coincidencia_montos(attrs.get('paso4_data'), form2b.paso7_data)
                if error_montos:
                    errores.append(f'Paso 4: {error_montos}')
        return errores


class Form2BSubmissionSerializer(FormularioSerializerBase):
    form_key = 'form2b'
    otro_form_key = 'form2a'
    class Meta(FormularioSerializerBase.Meta):
        model = Form2BSubmission
        fields = '__all__'

    def errores_negocio(self, attrs, archivos_nuevos, postulacion):
        form2a = postulacion.formulario(self.otro_form_key) if postulacion is not None else None
        return reglas.errores_form2b(
            attrs.get('paso7_data'), form2a.paso4_data if form2a else None, archivos_nuevos,
        )
