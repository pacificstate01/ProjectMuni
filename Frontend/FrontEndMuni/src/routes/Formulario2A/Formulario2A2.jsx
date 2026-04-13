import { useNavigate, useOutletContext } from "react-router-dom";
import styles from "../../css/login.module.css";
import { useState, useEffect } from "react";
import { useForm } from '../../context/numero_context';
import SmartFileInput from "../SmartFileInput";

const Formulario2A2 = () => {
  const navigate = useNavigate();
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
    domicilio: "", 
    comuna: "", 
    telefono: "", 
    correo: "",
    ...dbData // Load saved text data
  });

  useEffect(() => {
    if (concursoId) {
      setLocalFormData(prev => ({ ...prev, concurso_id: concursoId }));
      updateStepFormData('form2A', 'paso2', 'concurso_id', concursoId);
    }
  }, [concursoId]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setLocalFormData(prev => ({ ...prev, [name]: value }));
    updateStepFormData('form2A','paso2', name, value);

    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: "" }));
    }
  };

  // Format RUT as user types: 12.345.678-9
  const formatRut = (value) => {
    let clean = value.replace(/[^0-9kK]/g, '').toUpperCase();
    if (clean.length > 9) clean = clean.slice(0, 9);
    if (clean.length <= 1) return clean;
    
    const verifier = clean.slice(-1);
    const body = clean.slice(0, -1);
    
    let formatted = '';
    const reversed = body.split('').reverse();
    reversed.forEach((char, i) => {
      if (i > 0 && i % 3 === 0) formatted = '.' + formatted;
      formatted = char + formatted;
    });
    
    return `${formatted}-${verifier}`;
  };

  const handleRutChange = (e) => {
    const formatted = formatRut(e.target.value);
    setLocalFormData(prev => ({ ...prev, rut: formatted }));
    updateStepFormData('form2A', 'paso2', 'rut', formatted);
    if (errors.rut) setErrors(prev => ({ ...prev, rut: '' }));
  };

  // Format Phone as user types: +56 9 1234 5678
  const formatPhone = (value) => {
    let numbers = value.replace(/[^0-9]/g, '');
    
    // Auto-prepend 56 if user starts typing 9 (standard mobile prefix)
    if (numbers.length === 1 && numbers[0] === '9') {
      numbers = '569';
    }
    
    if (numbers.length > 11) numbers = numbers.slice(0, 11);
    if (numbers.length === 0) return '';

    if (numbers.length <= 2) {
      return '+' + numbers;
    } else if (numbers.length <= 3) {
      return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2);
    } else if (numbers.length <= 7) {
      return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2, 3) + ' ' + numbers.slice(3);
    } else {
      return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2, 3) + ' ' + numbers.slice(3, 7) + ' ' + numbers.slice(7);
    }
  };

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
    if (!localFormData.comuna?.trim()) newErrors.comuna = "Comuna requerida";
    if (!localFormData.telefono?.trim()) newErrors.telefono = "Teléfono requerido";
    if (!localFormData.correo?.trim()) newErrors.correo = "Correo requerido";
    
    // Email validation
    if (localFormData.correo && !/\S+@\S+\.\S+/.test(localFormData.correo)) {
      newErrors.correo = "Correo electrónico inválido";
    }
    // RUT validation
    if (localFormData.rut && !/^\d{1,2}\.\d{3}\.\d{3}-[0-9kK]$/.test(localFormData.rut)) {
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
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg ">
      <h2 className="text-xl font-bold text-blue-800 mb-6 border-b-2 border-blue-200 pb-2">
        II. IDENTIFICACIÓN DEL REPRESENTANTE LEGAL:
      </h2>

      <div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 h-10">1. Nombre: *</label>
            <input
              type="text"
              name="nombre"
              value={localFormData.nombre || ""}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("nombre") ? "border-red-500" : "border-gray-300"}`}
              style={{ color: "#000" }}
            />
            {getError("nombre") && <p className="text-red-500 text-xs mt-1">{getError("nombre")}</p>}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 h-10">2. RUT: *</label>
            <input
              type="text"
              name="rut"
              value={localFormData.rut || ""}
              onChange={handleRutChange}
              placeholder="12.345.678-9"
              maxLength={12}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("rut") ? "border-red-500" : "border-gray-300"}`}
              style={{ color: "#000" }}
            />
            {getError("rut") && <p className="text-red-500 text-xs mt-1">{getError("rut")}</p>}
          </div>
        </div>

        {/* --- 4. NEW SMART FILE INPUT --- */}
        <div className="space-y-2 mt-4">
            <SmartFileInput 
                label="3. Adjuntar documento que acredita representación: *"
                name="documento_representacion"
                currentFileUrl={dbData.documento_representacion} // Logic: URL from DB
                newFile={contextFiles.documento_representacion}  // Logic: File Object from User
                onChange={handleFileUpdate}
                maxSize = {MAX_FILE_SIZE}
                onError = {handleFileError}
            />
            {getError("documento_representacion") && (
                <p className="text-red-500 text-lg mt-1">{getError("documento_representacion")}</p>
            )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">4. Domicilio: *</label>
            <input
              type="text"
              name="domicilio"
              value={localFormData.domicilio || ""}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("domicilio") ? "border-red-500" : "border-gray-300"}`}
              style={{ color: "#000" }}
            />
            {getError("domicilio") && <p className="text-red-500 text-xs mt-1">{getError("domicilio")}</p>}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">5. Comuna: *</label>
            <input
              type="text"
              name="comuna"
              value={localFormData.comuna || ""}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("comuna") ? "border-red-500" : "border-gray-300"}`}
              style={{ color: "#000" }}
            />
            {getError("comuna") && <p className="text-red-500 text-xs mt-1">{getError("comuna")}</p>}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">6. Teléfono: *</label>
            <input
              type="text"
              name="telefono"
              value={localFormData.telefono || ""}
              onChange={handlePhoneChange}
              placeholder="+56 9 1234 5678"
              maxLength={16}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("telefono") ? "border-red-500" : "border-gray-300"}`}
              style={{ color: "#000" }}
            />
            {getError("telefono") && <p className="text-red-500 text-xs mt-1">{getError("telefono")}</p>}
          </div>
          
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">7. Correo Electrónico: *</label>
            <input
              type="email"
              name="correo"
              value={localFormData.correo || ""}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("correo") ? "border-red-500" : "border-gray-300"}`}
              style={{ color: "#000" }}
            />
            {getError("correo") && <p className="text-red-500 text-xs mt-1">{getError("correo")}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Formulario2A2;