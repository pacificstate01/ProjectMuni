import { useOutletContext } from "react-router-dom";
import { useState, useEffect } from "react";
import { useForm } from '../../context/numero_context';
import SmartFileInput from "../../components/forms/SmartFileInput";
import CampoTelefono from "../../components/forms/CampoTelefono";
import { FormInput, FormSection } from "../../components/forms";
import CampoRut from "../../components/forms/CampoRut";
import { useCampoBloqueado } from "../../context/SubsanacionContext";
import { isValidEmail, isValidPhone, PHONE_ERROR, errorRut, soloLetras, soloDireccion, sinEspacios, textoLibre, tieneLetra } from "../../utils/formHelpers";

const Formulario2A2 = () => {
  const { concursoId } = useOutletContext();
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const [errors, setErrors] = useState({});
  const bloqueado = useCampoBloqueado();
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
   
  // 1. Get Data cleanly from Context
  const stepData = getFormData('form2A').paso2 || {};
  const dbData = stepData.formData || {};   // URLs strings from Database
  const contextFiles = stepData.files || {}; // File Objects (New Uploads)

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId, 
    nombre: "", 
    rut: "", 
    rut_body: "",
    rut_dv: "",
    domicilio: "", 
    comuna: "Arica", 
    telefono: "", 
    correo: "",
    correo_confirmacion: "",
    ...dbData // Load saved text data
  });

  useEffect(() => {
    if (concursoId) {
      setLocalFormData(prev => ({ ...prev, concurso_id: concursoId }));
      updateStepFormData('form2A', 'paso2', 'concurso_id', concursoId);
    }
  }, [concursoId]);

  // The representative's comuna starts as Arica (drafts from before it was saved have
  // none): it's saved like any other field, so the server gets what the screen shows
  useEffect(() => {
    if (!dbData.comuna) updateStepFormData('form2A', 'paso2', 'comuna', localFormData.comuna || "Arica");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the step opens
  }, []);

  // Characters each field accepts while typing
  const FILTROS = {
    nombre: soloLetras, domicilio: soloDireccion, comuna: soloLetras, correo: sinEspacios, correo_confirmacion: sinEspacios,
  };

  const handleInputChange = (e) => {
    const { name } = e.target;
    const value = (FILTROS[name] || textoLibre)(e.target.value);
    setLocalFormData(prev => ({ ...prev, [name]: value }));
    updateStepFormData('form2A','paso2', name, value);

    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: "" }));
    }
  };

  // The RUT as its two boxes (older drafts saved only "rut")
  const rutCuerpo = localFormData.rut_body || (localFormData.rut || "").split("-")[0];
  const rutDv = localFormData.rut_dv || (localFormData.rut || "").split("-")[1] || "";

  // The applicant types the number and the verification digit; validateForm checks them
  const handleRutChange = ({ cuerpo, dv, rut }) => {
    const updatedData = { ...localFormData, rut_body: cuerpo, rut_dv: dv, rut };
    setLocalFormData(updatedData);
    updateStepFormData('form2A', 'paso2', 'rut_body', cuerpo);
    updateStepFormData('form2A', 'paso2', 'rut_dv', dv);
    updateStepFormData('form2A', 'paso2', 'rut', rut);
    if (errors.rut) setErrors(prev => ({ ...prev, rut: '' }));
  };

  // Phone: the 8 digits after +56 9
  const handlePhoneChange = (digitos) => {
    setLocalFormData(prev => ({ ...prev, telefono: digitos }));
    updateStepFormData('form2A', 'paso2', 'telefono', digitos);
    if (errors.telefono) setErrors(prev => ({ ...prev, telefono: '' }));
  };

  // 2. Simplified File Handler for SmartInput
  const handleFileUpdate = (name, file) => {
    updateStepFile('form2A', 'paso2', name, file);
    
    // Clear error if file is selected
    if (errors[name]) {
        setErrors(prev => ({ ...prev, [name]: "" }));
    }
  };

  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso2') {
        const isValid = validateForm();
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso2',
            isValid: isValid,
            errors: errors
          }
        });
        window.dispatchEvent(validationEvent);
      }
    };
    window.addEventListener('validateStep', handleValidateStep);
    return () => window.removeEventListener('validateStep', handleValidateStep);
  }, [localFormData, contextFiles, dbData]); // Depend on context files & dbData

  const validateForm = () => {
    const newErrors = {};
    
    if (!concursoId) newErrors.concurso_id = "ID del concurso no encontrado";
    if (!localFormData.nombre?.trim()) newErrors.nombre = "Nombre requerido";
    if (!localFormData.rut?.trim()) newErrors.rut = "RUT requerido";
    if (!localFormData.domicilio?.trim()) newErrors.domicilio = "Domicilio requerido";
    // Asked from this version on: a subsanación that keeps it locked doesn't ask for it
    if (!bloqueado("comuna")) {
      if (!localFormData.comuna?.trim()) newErrors.comuna = "Comuna requerida";
      else if (!tieneLetra(localFormData.comuna)) newErrors.comuna = "Ingrese el nombre de la comuna";
    }
    if (!localFormData.telefono?.trim()) newErrors.telefono = "Teléfono requerido";
    if (!localFormData.correo?.trim()) newErrors.correo = "Correo requerido";
    if (!localFormData.correo_confirmacion?.trim()) newErrors.correo_confirmacion = "Confirme su correo";
    
    // Email: the server's rule. Skipped for an email the reviewer did not flag in a
    // subsanación (sent before this check existed, and it can't be changed now).
    if (localFormData.correo && !bloqueado("correo") && !isValidEmail(localFormData.correo)) {
      newErrors.correo = "Correo electrónico inválido";
    }
    // Email confirmation must match
    if (localFormData.correo && localFormData.correo_confirmacion &&
        localFormData.correo !== localFormData.correo_confirmacion) {
      newErrors.correo_confirmacion = "Los correos electrónicos no coinciden";
    }
    // Phone validation (Chilean format, +56 prefix)
    if (localFormData.telefono?.trim() && !isValidPhone(localFormData.telefono)) {
      newErrors.telefono = PHONE_ERROR;
    }
    // RUT: the number and the verification digit the applicant typed must match
    if (localFormData.rut && !bloqueado("rut")) {
      const errorDelRut = errorRut(rutCuerpo, rutDv);
      if (errorDelRut) newErrors.rut = errorDelRut;
    }

    // 3. Smart File Validation
    // Valid if: (We have a NEW file) OR (We have an OLD file URL)
    const hasFile = contextFiles.documento_representacion || dbData.documento_representacion;
    
    if (!hasFile) {
        newErrors.documento_representacion = "Documento requerido";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }; 
  const handleFileError = (errors) => {
    setErrors(prev =>({
      ...prev,
      [errors.field]: errors.message
    }));
  };
  const getError = (field) => errors[field];

  return (
    <FormSection title="II. IDENTIFICACIÓN DEL REPRESENTANTE LEGAL:">
      <div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormInput
            label="1. Nombre:"
            name="nombre"
            value={localFormData.nombre}
            onChange={handleInputChange}
            maxLength={150}
            error={getError("nombre")}
            required
          />
          <CampoRut
            label="2. RUT"
            cuerpo={rutCuerpo}
            dv={rutDv}
            onChange={handleRutChange}
            error={getError("rut")}
            required
          />
        </div>

        {/* --- SMART FILE INPUT --- */}
        <div className="space-y-2 mt-4">
            <SmartFileInput 
                label="3. Adjuntar documento que acredita representación: *"
                name="documento_representacion"
                currentFileUrl={dbData.documento_representacion}
                newFile={contextFiles.documento_representacion}
                onChange={handleFileUpdate}
                maxSize = {MAX_FILE_SIZE}
                onError = {handleFileError}
            />
            {getError("documento_representacion") && (
                <p className="text-red-500 text-lg mt-1">{getError("documento_representacion")}</p>
            )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <FormInput
            label="4. Domicilio:"
            name="domicilio"
            value={localFormData.domicilio}
            onChange={handleInputChange}
            maxLength={255}
            error={getError("domicilio")}
            required
          />
          <FormInput
            label="5. Comuna:"
            name="comuna"
            value={localFormData.comuna}
            onChange={handleInputChange}
            placeholder="Ej: Arica"
            maxLength={100}
            error={getError("comuna")}
            required
          />
          <CampoTelefono
            label="6. Teléfono (celular):"
            name="telefono"
            value={localFormData.telefono || ""}
            onChange={handlePhoneChange}
            error={getError("telefono")}
            required
          />
          <FormInput
            label="7. Correo Electrónico:"
            name="correo"
            type="email"
            value={localFormData.correo}
            onChange={handleInputChange}
            placeholder="ejemplo@correo.cl"
            maxLength={254}
            error={getError("correo")}
            required
          />
          <FormInput
            label="7.1 Confirmar Correo:"
            name="correo_confirmacion"
            type="email"
            value={localFormData.correo_confirmacion}
            onChange={handleInputChange}
            placeholder="Reingrese su correo"
            maxLength={254}
            error={getError("correo_confirmacion")}
            required
          />
        </div>
      </div>
    </FormSection>
  );
};

export default Formulario2A2;