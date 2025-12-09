import React, { useState, useEffect } from 'react';
import { useForm } from "../../context/numero_context";
import { useNavigate, useOutletContext } from "react-router-dom"; 
const Formulario2A6 = () => {
  const { concursoId } = useOutletContext();
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  
  
  const existingData = getFormData('form2A').paso6;

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId, 
    no_residente_info: '',
    documentos: {
      doc1: null, doc2: null, doc3: null,
      doc4: null, doc5: null, doc6: null, doc7: null, doc8: null,
      doc9: null, doc10: null, doc11: null, doc12: null, doc13: null, doc14: null
    },
    fecha_presentacion: {
      dia: '',
      mes: '',
      año: ''
    },
    representante_legal: '',
    ...existingData.formData 
  });

  const [errors, setErrors] = useState({});
  useEffect(() => {
    if (concursoId) {
      console.log("Concurso ID:", concursoId);
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));
      // Also update in context if needed
      updateStepFormData('form2A', 'paso6', 'concurso_id', concursoId);
    }
  }, [concursoId]);

  useEffect(() => {
    if (existingData.files) {
      const newDocumentos = { ...localFormData.documentos };
      Object.keys(existingData.files).forEach(docKey => {
        newDocumentos[docKey] = existingData.files[docKey];
      });
      
      setLocalFormData(prev => ({
        ...prev,
        documentos: newDocumentos
      }));
    }
  }, [existingData.files]);

  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso6') {
        const isValid = validateForm();
        
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso6',
            isValid: isValid,
            errors: errors
          }
        });
        window.dispatchEvent(validationEvent);
      }
    };

    window.addEventListener('validateStep', handleValidateStep);
    return () => {
      window.removeEventListener('validateStep', handleValidateStep);
    };
  }, [localFormData, errors]);

  const handleFileChange = (docNumber, file) => {
    const newDocumentos = {
      ...localFormData.documentos,
      [`doc${docNumber}`]: file
    };
    
    const newFormData = {
      ...localFormData,
      documentos: newDocumentos
    };
    
    setLocalFormData(newFormData);
    updateStepFile('form2A','paso6', `doc${docNumber}`, file);
    
    // Clear error for this document
    if (errors[`doc${docNumber}`]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[`doc${docNumber}`];
        return newErrors;
      });
    }
  };

  const handleDateChange = (field, value) => {
    const newFecha = {
      ...localFormData.fecha_presentacion,
      [field]: value
    };
    
    const newFormData = {
      ...localFormData,
      fecha_presentacion: newFecha
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2A','paso6', 'fecha_presentacion', newFecha);
    
    
    if (errors.fecha_presentacion) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.fecha_presentacion;
        return newErrors;
      });
    }
  };

  const handleNonResidentInfoChange = (value) => {
    const newFormData = {
      ...localFormData,
      no_residente_info: value
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2A','paso6', 'no_residente_info', value);
    
   
    if (errors.no_residente_info) {
      setErrors(prev => ({
        ...prev,
        no_residente_info: ""
      }));
    }
  };

  const handleLegalRepresentativeChange = (value) => {
    const newFormData = {
      ...localFormData,
      representante_legal: value
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2A','paso6', 'representante_legal', value);
    
    if (errors.representante_legal) {
      setErrors(prev => ({
        ...prev,
        representante_legal: ""
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    
    if (!localFormData.no_residente_info.trim()) {
      newErrors.no_residente_info = "Debe describir cómo los beneficios del proyecto favorecerán a los habitantes de Arica";
    }

    
    const requiredDocs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14];
    requiredDocs.forEach(docNumber => {
      if (!localFormData.documentos[`doc${docNumber}`]) {
        newErrors[`doc${docNumber}`] = "Documento requerido";
      }
    });

    
    const { dia, mes, año } = localFormData.fecha_presentacion;
    if (!dia || !mes || !año) {
      newErrors.fecha_presentacion = "Fecha de presentación requerida";
    } else {
      const dayNum = parseInt(dia);
      const yearNum = parseInt(año);
      const month = mes.toLowerCase();
      
      const validMonths = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 
                          'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
      
      if (dayNum < 1 || dayNum > 31) {
        newErrors.fecha_presentacion = "Día inválido (1-31)";
      } else if (!validMonths.includes(month)) {
        newErrors.fecha_presentacion = "Mes inválido (ej: enero, febrero...)";
      } else if (yearNum < 2023 || yearNum > 2030) {
        newErrors.fecha_presentacion = "Año inválido (2023-2030)";
      }
    }

    
    if (!localFormData.representante_legal.trim()) {
      newErrors.representante_legal = "Nombre del representante legal requerido";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const getError = (field) => errors[field];

  const FileUploadWithLabel = ({ docNumber, label, isOptional = false }) => {
    const docKey = `doc${docNumber}`;
    const hasFile = localFormData.documentos[docKey];
    const hasError = getError(docKey);
    
    return (
      <tr className="hover:bg-gray-50">
        <td className="border border-gray-300 p-4">
          <div className="space-y-2 relative">
            <label className="block">
              <input
                className={`block w-full text-sm text-gray-500
                          file:mr-4 file:py-2 file:px-4
                          file:rounded-full file:border-0
                          file:text-sm file:font-semibold
                          file:bg-blue-50 file:text-blue-700
                          hover:file:bg-blue-100
                          cursor-pointer ${hasError ? 'border-red-500 border-2 rounded-lg' : ''}`}
                type="file"
                onChange={(e) => handleFileChange(docNumber, e.target.files[0])}
              />
            </label>
            
          
            {hasFile && (
              <>
                <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center border-2 border-white">
                  <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="text-xs text-green-600 font-medium truncate">
                  {hasFile.name || "Documento cargado"}
                </p>
              </>
            )}
            
            {hasError && (
              <p className="text-xs text-red-500 mt-1">{hasError}</p>
            )}
            {isOptional && (
              <p className="text-xs text-gray-500 italic">
                Opcional
              </p>
            )}
          </div>
        </td>
        <td className="border border-gray-300 px-4 py-3">
          {label}
          {isOptional && (
            <span className="text-xs text-gray-500 italic ml-2">(Opcional)</span>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div className="w-full mx-auto p-6 bg-white space-y-8">
      
      <div className={`border rounded-lg p-6 ${
        getError('no_residente_info') ? 'border-red-500 bg-red-50' : 'border-gray-300'
      }`}>
        <h2 className="text-lg font-bold mb-4">
          VI.- INSTITUCIONES QUE NO TENGAN DOMICILIO EN LA COMUNA *
        </h2>
        <p className="text-sm text-gray-700 mb-4">
          Las organizaciones que no cuenten con sede en la comuna de Arica, deberán señalar a continuación 
          la forma en que los beneficios del proyecto favorecerán a los habitantes de la comuna de Arica 
          (si la organización cuenta con domicilio en la comuna de Arica, dejar en blanco el presente recuadro).
        </p>
        
        <textarea
          value={localFormData.no_residente_info}
          onChange={(e) => handleNonResidentInfoChange(e.target.value)}
          className={`w-full h-32 px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
            getError('no_residente_info') ? 'border-red-500' : 'border-gray-300'
          }`}
          placeholder="Describa cómo los beneficios del proyecto favorecerán a los habitantes de la comuna de Arica..."
          style={{ color: "#000" }}
        />
        {getError('no_residente_info') && (
          <p className="text-red-500 text-xs mt-2">{getError('no_residente_info')}</p>
        )}
      </div>

      {/* Required Documents Table */}
      <div className="text-black border border-gray-300 rounded-lg overflow-hidden">
        <h2 className="text-blue-800 text-lg font-bold p-4 bg-gray-50 border-b border-gray-300">
          ANTECEDENTES OBLIGATORIOS QUE ADJUNTA:
        </h2>
        
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="border border-gray-300 px-4 py-2 font-semibold text-center">
                  DOCUMENTO QUE PRESENTA
                </th>
                <th className="border border-gray-300 px-4 py-2 font-semibold text-center">
                  CHECK LIST DE DOCUMENTO(S)
                </th>
              </tr>
            </thead>
            <tbody>
              <FileUploadWithLabel docNumber={1} label="1. Fotocopia del RUT de la organización postulante." />
              <FileUploadWithLabel docNumber={2} label="2. Fotocopia de la Cédula de Identidad del representante legal." />
              <FileUploadWithLabel docNumber={3} label="3. Documento que acredite domicilio de la organización postulante." />
              <FileUploadWithLabel docNumber={14} label="4. Certificado que acredite que tanto la Personalidad Jurídica y el Directorio se encuentran vigentes, emitido por el Servicio de Registro Civil e Identificación, cuya fecha de emisión no sea anterior a 60 días a la fecha de presentación del mismo." />
              <FileUploadWithLabel docNumber={4} label="5. Certificado de inscripción en el Registro de Personas Jurídicas receptoras de fondos públicos, cuya fecha de emisión no sea anterior a 60 días a la fecha de presentación del mismo. (www.registros19662.cl)." />
              <FileUploadWithLabel docNumber={5} label="6. Documento que acredite haber presentado rendiciones de cuenta o que ésta se encuentra aprobada, respecto de aquellos proyectos financiados con aportes provenientes de subvención, presupuesto participativo, FONDEVE o cualquier otro aporte municipal." />
              <FileUploadWithLabel docNumber={6} label="7. Constancia de publicación en un sitio electrónico de la rendición de fondos públicos o municipales entregados por subvenciones u otros aportes." />
              <FileUploadWithLabel docNumber={7} label="8. Copia de instrumento bancario o financiero, ya sea libreta de ahorro, cuenta corriente o vista, a nombre de la organización postulante, que contenga el tipo y número de cuenta, y el nombre de la institución bancaria o financiera." />
              <FileUploadWithLabel docNumber={8} label="9. Copia de los Estatutos de la organización y sus modificaciones, si las hubiere (salvo organizaciones regidas por la Ley 19.418 y las entidades que hayan acompañado sus estatutos en postulaciones anteriores, y siempre que éstos se mantengan vigentes)." />
              <FileUploadWithLabel docNumber={9} label="10. Tres (3) cotizaciones por ítem de gastos, en que se funde y justifique el cálculo del financiamiento solicitado. Si la solicitud consiste en financiar gasto en prestación de servicios, adjuntar currículum vitae debidamente firmado y certificado de título debidamente registrado y reconocido, si este ha sido obtenido en el extranjero, y si la solicitud consiste en financiar gasto en personal, adjuntar contrato de trabajo, liquidaciones de sueldo y documentos que respalden el pago de las leyes sociales." />
              <FileUploadWithLabel docNumber={10} label="11. Listado de los beneficiarios directos del proyecto (Ej.: Registro de Socios)." />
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
          Todos estos antecedentes deben ser depositados en Oficina de Partes, mediante Oficio Conductor dirigido al Sr. Alcalde -
        </p>
        
        <div className="flex items-center justify-center space-x-2 mb-6">
          <span className="text-sm">ARICA,</span>
          <input
            type="text"
            value={localFormData.fecha_presentacion.dia}
            onChange={(e) => handleDateChange('dia', e.target.value)}
            className={`w-16 px-2 py-1 border rounded text-center ${
              getError('fecha_presentacion') ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="día"
            maxLength={2}
            style={{ color: "#000" }}
          />
          <span className="text-sm">de</span>
          <input
            type="text"
            value={localFormData.fecha_presentacion.mes}
            onChange={(e) => handleDateChange('mes', e.target.value)}
            className={`w-24 px-2 py-1 border rounded text-center ${
              getError('fecha_presentacion') ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="mes"
            style={{ color: "#000" }}
          />
          <span className="text-sm">de</span>
          <input
            type="text"
            value={localFormData.fecha_presentacion.año}
            onChange={(e) => handleDateChange('año', e.target.value)}
            className={`w-20 px-2 py-1 border rounded text-center ${
              getError('fecha_presentacion') ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="año"
            maxLength={4}
            style={{ color: "#000" }}
          />
        </div>
        {getError('fecha_presentacion') && (
          <p className="text-red-500 text-xs text-center mb-4">{getError('fecha_presentacion')}</p>
        )}

        <div className="text-center border-t border-gray-300 pt-6">
          <input
            type="text"
            value={localFormData.representante_legal}
            onChange={(e) => handleLegalRepresentativeChange(e.target.value)}
            className={`w-96 px-3 py-2 border rounded text-center mb-2 ${
              getError('representante_legal') ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="Nombre, firma y timbre del Representante Legal"
            style={{ color: "#000" }}
          />
          {getError('representante_legal') && (
            <p className="text-red-500 text-xs mb-2">{getError('representante_legal')}</p>
          )}
          <p className="text-xs text-gray-500">Nombre, firma y timbre del Representante Legal</p>
        </div>
      </div>
    </div>
  );
}

export default Formulario2A6;