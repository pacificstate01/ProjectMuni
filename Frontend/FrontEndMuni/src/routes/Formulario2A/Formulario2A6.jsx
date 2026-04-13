import React, { useState, useEffect } from 'react';
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom"; 
import SmartFileInput from '../SmartFileInput';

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

  const handleDateChange = (field, value) => {
    const newFecha = { ...localFormData.fecha_presentacion, [field]: value };
    setLocalFormData(prev => ({ ...prev, fecha_presentacion: newFecha }));
    updateStepFormData('form2A','paso6', 'fecha_presentacion', newFecha);
    if (errors.fecha_presentacion) setErrors(prev => ({ ...prev, fecha_presentacion: null }));
  };

  const handleTextChange = (field, value) => {
    setLocalFormData(prev => ({ ...prev, [field]: value }));
    updateStepFormData('form2A', 'paso6', field, value);
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) newErrors.concurso_id = "ID del concurso no encontrado";
    
  

    const requiredDocs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14];
    
    requiredDocs.forEach(docNumber => {
      const fieldName = `doc${docNumber}`;
      const hasNew = contextFiles[fieldName];
      const hasOld = dbData[fieldName] || (dbData.documentos && dbData.documentos[fieldName]);

      if (!hasNew && !hasOld) {
        newErrors[fieldName] = "Documento requerido";
      }
    });

    // Date Validation
    const { dia, mes, año } = localFormData.fecha_presentacion || {};
    if (!dia || !mes || !año) {
      newErrors.fecha_presentacion = "Fecha de presentación requerida";
    }

    if (!localFormData.representante_legal?.trim()) {
      newErrors.representante_legal = "Nombre del representante legal requerido";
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
        </td>
      </tr>
    );
  };

  return (
    <div className="w-full mx-auto p-6 bg-white space-y-8">
      
      {/* Non-Resident Info */}
      <div className={`border rounded-lg p-6 ${getError('no_residente_info') ? 'border-red-500 bg-red-50' : 'border-gray-300'}`}>
        <h2 className="text-lg font-bold mb-4">VI.- INSTITUCIONES QUE NO TENGAN DOMICILIO EN LA COMUNA *</h2>
          <div className="mb-6 bg-white p-4 rounded-lg space-y-3">
          <p className="text-sm text-gray-600 mb-2">
            ¿La institución tiene domicilio en la comuna?
          </p>
          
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
              <FileUploadWithLabel docNumber={6} label="7. Constancia de publicación en un sitio electrónico..." />
              <FileUploadWithLabel docNumber={7} label="8. Copia de instrumento bancario o financiero..." />
              <FileUploadWithLabel docNumber={8} label="9. Copia de los Estatutos de la organización..." />
              <FileUploadWithLabel docNumber={9} label="10. Tres (3) cotizaciones por ítem de gastos..." />
              <FileUploadWithLabel docNumber={10} label="11. Listado de los beneficiarios directos..." />
              <FileUploadWithLabel docNumber={11} label="12. Informes de la Comisión Técnica." />
              <FileUploadWithLabel docNumber={12} label="13. Memoria del proyecto o programa." isOptional={true} />
              <FileUploadWithLabel docNumber={13} label="14. Antecedentes varios según estime la organización." />
            </tbody>
          </table>
        </div>
      </div>

      {/* Submission Section */}
      <div className="border border-gray-300 rounded-lg p-6">
        <p className="text-sm text-gray-700 mb-4">
          Todos estos antecedentes deben ser depositados en Oficina de Partes...
        </p>
        
        <div className="flex items-center justify-center space-x-2 mb-6">
          <span className="text-sm">ARICA,</span>
          <input
            type="text" value={localFormData.fecha_presentacion.dia || ''}
            onChange={(e) => handleDateChange('dia', e.target.value)}
            className="w-16 px-2 py-1 border border-gray-300 rounded text-center"
            placeholder="día" maxLength={2} style={{ color: "#000" }}
          />
          <span className="text-sm">de</span>
          <input
            type="text" value={localFormData.fecha_presentacion.mes || ''}
            onChange={(e) => handleDateChange('mes', e.target.value)}
            className="w-24 px-2 py-1 border border-gray-300 rounded text-center"
            placeholder="mes" maxLength={20} style={{ color: "#000" }}
          />
          <span className="text-sm">de</span>
          <input
            type="text" value={localFormData.fecha_presentacion.año || ''}
            onChange={(e) => handleDateChange('año', e.target.value)}
            className="w-20 px-2 py-1 border border-gray-300 rounded text-center"
            placeholder="año" maxLength={4} style={{ color: "#000" }}
          />
        </div>
        {getError('fecha_presentacion') && <p className="text-red-500 text-xs text-center mb-4">{getError('fecha_presentacion')}</p>}

        <div className="text-center border-t border-gray-300 pt-6">
          <input
            type="text"
            value={localFormData.representante_legal || ''}
            onChange={(e) => handleTextChange('representante_legal', e.target.value)}
            className="w-96 px-3 py-2 border border-gray-300 rounded text-center mb-2"
            placeholder="Nombre, firma y timbre del Representante Legal"
            maxLength={200}
            style={{ color: "#000" }}
          />
          {getError('representante_legal') && <p className="text-red-500 text-xs mb-2">{getError('representante_legal')}</p>}
          <p className="text-xs text-gray-500">Nombre, firma y timbre del Representante Legal</p>
        </div>
      </div>
    </div>
  );
}

export default Formulario2A6;