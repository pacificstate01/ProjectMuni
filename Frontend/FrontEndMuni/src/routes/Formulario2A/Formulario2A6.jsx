import React, { useState, useEffect } from 'react';
import { Campo } from "../../components/forms";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom"; 
import SmartFileInput from '../../components/forms/SmartFileInput';
import { soloLetras, sanitizeText } from "../../utils/formHelpers";
import { Obligatorio } from "../../components/forms/Obligatorio";

// Documents that must be attached (same list as subvencion/reglas.py DOCUMENTOS_OBLIGATORIOS)
const DOCUMENTOS_OBLIGATORIOS = [1, 2, 3, 4, 5, 8, 13, 14];
const Formulario2A6 = () => {
  const { concursoId } = useOutletContext();
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const stepData = getFormData('form2A').paso6 || {};
  const dbData = stepData.formData || {};    // URLs from Database
  const contextFiles = stepData.files || {}; // New File Objects

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId, 
    no_residente: dbData?.no_residente ?? false,
    comuna_actual: "",
    domicilio_actual: "",
    documentos: {}, 
    fecha_presentacion: { dia: '', mes: '', año: '' },
    representante_legal: '',
    ...dbData 
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (concursoId) {
      setLocalFormData(prev => ({ ...prev, concurso_id: concursoId }));
      updateStepFormData('form2A', 'paso6', 'concurso_id', concursoId);
    }
  }, [concursoId]);

  // Validation Listener
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso6') {
        const isValid = validateForm();
        window.dispatchEvent(new CustomEvent('stepValidation', {
          detail: { step: 'paso6', isValid: isValid, errors: errors }
        }));
      }
    };
    window.addEventListener('validateStep', handleValidateStep);
    return () => window.removeEventListener('validateStep', handleValidateStep);
  }, [localFormData, contextFiles, dbData]); // Depend on everything



    const handleRadioChange = (value) => {
    setLocalFormData(prev => ({
      ...prev,
      no_residente: value
    }));
    updateStepFormData("form2A", "paso6", "no_residente", value);
  };



  // 2. Simplified File Handler
  const handleFileChange = (docNumber, file) => {
    const fieldName = `doc${docNumber}`;
    
    // Update Context (Source of Truth for New Files)
    updateStepFile('form2A', 'paso6', fieldName, file);

    // Clear Error
    if (errors[fieldName]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[fieldName];
        return newErrors;
      });
    }
  };

  const handleTextChange = (field, valor) => {
    const value = field === "comuna_actual" ? soloLetras(valor) : sanitizeText(valor);
    setLocalFormData(prev => ({ ...prev, [field]: value }));
    updateStepFormData('form2A', 'paso6', field, value);
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) newErrors.concurso_id = "ID del concurso no encontrado";
    
  

    // Removed: 6 (constancia publicación - now optional), 9 (cotizaciones - moved to F2B), 11 (informe comisión - removed)
    
    DOCUMENTOS_OBLIGATORIOS.forEach(docNumber => {
      const fieldName = `doc${docNumber}`;
      const hasNew = contextFiles[fieldName];
      const hasOld = dbData[fieldName] || (dbData.documentos && dbData.documentos[fieldName]);

      if (!hasNew && !hasOld) {
        newErrors[fieldName] = "Documento requerido";
      }
    });

    // Date Validation (Removed per user request)
    // Representative Validation (Removed per user request)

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

  // 4. Refactored Component to use SmartFileInput
  const FileUploadWithLabel = ({ docNumber, label, isOptional = false }) => {
    const fieldName = `doc${docNumber}`;
    const error = getError(fieldName);
    
    // Resolve URL from DB (handle both flat and nested structures to be safe)
    const currentUrl = dbData[fieldName] || (dbData.documentos ? dbData.documentos[fieldName] : null);

    return (
      <tr className="hover:bg-gray-50">
        <td className="border border-gray-300 p-4 w-1/3">
           <SmartFileInput 
              label="" 
              name={fieldName}
              currentFileUrl={currentUrl}
              newFile={contextFiles[fieldName]}
              onChange={(name, file) => handleFileChange(docNumber, file)}
              maxSize = {MAX_FILE_SIZE}
              onError = {handleFileError}
           />
           {error && <p className="text-lg text-red-500 mt-1">{error}</p>}
           {isOptional && <p className="text-xs text-gray-500 italic mt-1">Opcional</p>}
        </td>
        <td className="border border-gray-300 px-4 py-3 align-middle text-sm text-gray-700">
          {label}
          {DOCUMENTOS_OBLIGATORIOS.includes(docNumber) && <Obligatorio />}
        </td>
      </tr>
    );
  };

  return (
    <div className="w-full mx-auto p-6 bg-white space-y-8">
      
      {/* Non-Resident Info */}
      <div className={`border rounded-lg p-6 ${getError('no_residente_info') ? 'border-red-500 bg-red-50' : 'border-gray-300'}`}>
        <h2 className="text-lg font-bold mb-4">VI.- INSTITUCIONES QUE NO TENGAN DOMICILIO EN LA COMUNA<Obligatorio /></h2>
          <div className="mb-6 bg-white p-4 rounded-lg space-y-3">
          <p className="text-sm text-gray-600 mb-2">
            ¿La institución tiene domicilio en la comuna?
          </p>
          
          <Campo name="no_residente" className="space-y-3">
          {/* Opción 1: Sí tiene */}
          <label className="flex items-center space-x-3 cursor-pointer">
            <input
              type="radio"
              name="no_residente"
              checked={localFormData.no_residente === false}
              onChange={() => handleRadioChange(false)}
              className="w-5 h-5 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-gray-700">Sí tiene domicilio en la comuna</span>
          </label>
          
          {/* Opción 2: No tiene */}
          <label className="flex items-center space-x-3 cursor-pointer">
            <input
              type="radio"
              name="no_residente"
              checked={localFormData.no_residente === true}
              onChange={() => handleRadioChange(true)}
              className="w-5 h-5 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-gray-700">No tiene domicilio en la comuna</span>
          </label>
          </Campo>

          {/* Conditional address fields for non-residents */}
          {localFormData.no_residente === true && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
              <p className="text-sm font-medium text-gray-700">Indique la ubicación actual de la institución:</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Campo name="comuna_actual">
                  <label className="block text-sm text-gray-600 mb-1">Comuna actual</label>
                  <input
                    type="text"
                    value={localFormData.comuna_actual || ""}
                    onChange={(e) => handleTextChange("comuna_actual", e.target.value)}
                    placeholder="Ej: Putre"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    style={{ color: "#000" }}
                  />
                </Campo>
                <Campo name="domicilio_actual">
                  <label className="block text-sm text-gray-600 mb-1">Domicilio actual</label>
                  <input
                    type="text"
                    value={localFormData.domicilio_actual || ""}
                    onChange={(e) => handleTextChange("domicilio_actual", e.target.value)}
                    placeholder="Ej: Calle Baquedano 123"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    style={{ color: "#000" }}
                  />
                </Campo>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Documents Table */}
      <div className="text-black border border-gray-300 rounded-lg overflow-hidden">
        <h2 className="text-blue-800 text-lg font-bold p-4 bg-gray-50 border-b border-gray-300">
          ANTECEDENTES OBLIGATORIOS QUE ADJUNTA:
        </h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="border border-gray-300 px-4 py-2 font-semibold text-center w-1/3">CHECK LIST DE DOCUMENTO(S)</th>
                <th className="border border-gray-300 px-4 py-2 font-semibold text-center">DOCUMENTO QUE PRESENTA</th>
              </tr>
            </thead>
            <tbody>
              <FileUploadWithLabel docNumber={1} label="1. Fotocopia del RUT de la organización postulante." />
              <FileUploadWithLabel docNumber={2} label="2. Fotocopia de la Cédula de Identidad del representante legal." />
              <FileUploadWithLabel docNumber={3} label="3. Documento que acredite domicilio de la organización postulante." />
              <FileUploadWithLabel docNumber={14} label="4. Certificado que acredite que tanto la Personalidad Jurídica..." />
              <FileUploadWithLabel docNumber={4} label="5. Certificado de inscripción en el Registro de Personas Jurídicas..." />
              <FileUploadWithLabel docNumber={5} label="6. Documento que acredite haber presentado rendiciones..." />
              <FileUploadWithLabel docNumber={6} label="7. Constancia de publicación en un sitio electrónico... (Solo aplica para instituciones con antigüedad)" isOptional={true} />
              <FileUploadWithLabel docNumber={7} label="8. Copia de instrumento bancario o financiero..." />
              <FileUploadWithLabel docNumber={8} label="9. Copia de los Estatutos de la organización..." />
              <FileUploadWithLabel docNumber={13} label="10. Antecedentes varios según estime la organización." />
            </tbody>
          </table>
        </div>
      </div>

      {/* Ends after Documents Table */}
    </div>
  );
}

export default Formulario2A6;