import { useOutletContext } from "react-router-dom";
import { useState, useEffect } from "react";
import { useForm } from '../../context/numero_context';
import SmartFileInput from "../../components/forms/SmartFileInput";
import { FormInput, FormSection, Campo } from "../../components/forms";
import { formatPhone, isValidEmail, isValidRut, isValidPhone, PHONE_ERROR, calculateRutVerificationDigit, soloLetras, sinEspacios, sanitizeText } from "../../utils/formHelpers";
import { Obligatorio } from "../../components/forms/Obligatorio";

const Formulario2A2 = () => {
  const { concursoId } = useOutletContext();
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const [errors, setErrors] = useState({});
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

  // Characters each field accepts while typing
  const FILTROS = { nombre: soloLetras, correo: sinEspacios, correo_confirmacion: sinEspacios };

  const handleInputChange = (e) => {
    const { name } = e.target;
    const value = (FILTROS[name] || sanitizeText)(e.target.value);
    setLocalFormData(prev => ({ ...prev, [name]: value }));
    updateStepFormData('form2A','paso2', name, value);

    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: "" }));
    }
  };

  // Format RUT body and auto-calculate DV
  const handleRutChange = (value) => {
    let clean = value.replace(/[^0-9]/g, '');
    if (clean.length > 8) clean = clean.slice(0, 8);
    
    // Format body with dots
    let formattedBody = '';
    const reversed = clean.split('').reverse();
    reversed.forEach((char, i) => {
      if (i > 0 && i % 3 === 0) formattedBody = '.' + formattedBody;
      formattedBody = char + formattedBody;
    });

    // Auto-calculate verification digit
    const dv = clean.length >= 7 ? calculateRutVerificationDigit(clean) : '';
    const fullRut = dv ? `${formattedBody}-${dv}` : formattedBody;

    const updatedData = { ...localFormData, rut_body: formattedBody, rut_dv: dv, rut: fullRut };
    setLocalFormData(updatedData);
    updateStepFormData('form2A', 'paso2', 'rut_body', formattedBody);
    updateStepFormData('form2A', 'paso2', 'rut_dv', dv);
    updateStepFormData('form2A', 'paso2', 'rut', fullRut);
    if (errors.rut) setErrors(prev => ({ ...prev, rut: '' }));
  };

  // Format Phone as user types
  const handlePhoneChange = (e) => {
    const formatted = formatPhone(e.target.value);
    setLocalFormData(prev => ({ ...prev, telefono: formatted }));
    updateStepFormData('form2A', 'paso2', 'telefono', formatted);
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
    if (!localFormData.telefono?.trim()) newErrors.telefono = "Teléfono requerido";
    if (!localFormData.correo?.trim()) newErrors.correo = "Correo requerido";
    if (!localFormData.correo_confirmacion?.trim()) newErrors.correo_confirmacion = "Confirme su correo";
    
    // Email validation
    if (localFormData.correo && !isValidEmail(localFormData.correo)) {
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
    // RUT validation
    if (localFormData.rut && !isValidRut(localFormData.rut)) {
      newErrors.rut = "Formato de RUT inválido (ej: 12.345.678-9)";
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
            error={getError("nombre")}
            required
          />
          <Campo name="rut" className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">2. RUT<Obligatorio /></label>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={localFormData.rut_body || (localFormData.rut || "").split("-")[0]}
                onChange={(e) => handleRutChange(e.target.value)}
                placeholder="12.345.678"
                maxLength={10}
                className={`flex-1 px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("rut") ? "border-red-500" : "border-gray-300"
                  }`}
                style={{ color: "#000" }}
              />
              <span className="text-lg font-bold text-gray-500">-</span>
              <input
                type="text"
                value={localFormData.rut_dv || (localFormData.rut || "").split("-")[1] || ""}
                readOnly
                className="w-12 px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-center font-bold"
                style={{ color: "#000" }}
                placeholder="DV"
              />
            </div>
            {getError("rut") && (
              <p className="text-red-500 text-xs mt-1">{getError("rut")}</p>
            )}
            <p className="text-xs text-gray-500">El dígito verificador se calcula automáticamente</p>
          </Campo>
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
            error={getError("domicilio")}
            required
          />
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">5. Comuna:<Obligatorio /></label>
            <input
              type="text"
              value="Arica"
              disabled
              className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600 cursor-not-allowed"
            />
          </div>
          <FormInput
            label="6. Teléfono:"
            name="telefono"
            value={formatPhone(localFormData.telefono || "")}
            onChange={handlePhoneChange}
            placeholder="+56 9 1234 5678"
            maxLength={16}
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
            error={getError("correo_confirmacion")}
            required
          />
        </div>
      </div>
    </FormSection>
  );
};

export default Formulario2A2;