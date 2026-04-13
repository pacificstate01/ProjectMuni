import React, { useState, useEffect } from 'react';
import { useForm } from "../../context/numero_context";
import { useNavigate, useOutletContext } from "react-router-dom";
const Formulario2B6 = () => {
  const { updateStepFormData, getFormData } = useForm();
  

  const existingData = getFormData('form2B').paso6;
  const { concursoId } = useOutletContext();
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    resultados: Array.from({length: 5}, () => ({
      resultado: '',
      nivelExito: '',
      mediosVerificacion: ''
    })),
    ...existingData.formData 
  });

  useEffect(() => {
          if (concursoId) {
            console.log("Concurso ID in Formulario2B6:", concursoId);
            setLocalFormData(prev => ({
              ...prev,
              concurso_id: concursoId
            }));
            updateStepFormData('form2B', 'paso6', 'concurso_id', concursoId);
          }
        }, [concursoId]);
        const [errors, setErrors] = useState({});

  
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

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateForm = () => {
    const newErrors = {};
    let hasAtLeastOneResult = false;
    let hasCompleteResults = true;
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    // Validate resultados
    localFormData.resultados.forEach((resultado, index) => {
      const hasData = resultado.resultado.trim() || resultado.nivelExito.trim() || 
                     resultado.mediosVerificacion.trim();

      if (hasData) {
        hasAtLeastOneResult = true;

        // Validate resultado description
        if (!resultado.resultado.trim()) {
          newErrors[`resultado_${index}`] = 'La descripción del resultado es obligatoria';
          hasCompleteResults = false;
        } else if (resultado.resultado.trim().length < 10) {
          newErrors[`resultado_${index}`] = 'La descripción debe tener al menos 10 caracteres';
        } else if (resultado.resultado.trim().length > 300) {
          newErrors[`resultado_${index}`] = 'La descripción no puede exceder los 300 caracteres';
        }

        // Validate nivel de éxito
        if (!resultado.nivelExito.trim()) {
          newErrors[`nivelExito_${index}`] = 'El nivel de éxito es obligatorio';
          hasCompleteResults = false;
        } else if (resultado.nivelExito.trim().length < 5) {
          newErrors[`nivelExito_${index}`] = 'El nivel de éxito debe tener al menos 5 caracteres';
        } else if (resultado.nivelExito.trim().length > 200) {
          newErrors[`nivelExito_${index}`] = 'El nivel de éxito no puede exceder los 200 caracteres';
        }

        // Validate medios de verificación
        if (!resultado.mediosVerificacion.trim()) {
          newErrors[`mediosVerificacion_${index}`] = 'Los medios de verificación son obligatorios';
          hasCompleteResults = false;
        } else if (resultado.mediosVerificacion.trim().length < 10) {
          newErrors[`mediosVerificacion_${index}`] = 'Los medios de verificación deben tener al menos 10 caracteres';
        } else if (resultado.mediosVerificacion.trim().length > 300) {
          newErrors[`mediosVerificacion_${index}`] = 'Los medios de verificación no pueden exceder los 300 caracteres';
        }
      }
    });

    if (!hasAtLeastOneResult) {
      newErrors.resultado_0 = 'Debe completar al menos un resultado esperado';
    } else if (!hasCompleteResults) {
      newErrors.resultado_0 = 'Debe completar todos los campos para cada resultado';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleResultadoChange = (index, field, value) => {
    const nuevosResultados = [...localFormData.resultados];
    
    nuevosResultados[index] = {
      ...nuevosResultados[index],
      [field]: validateText(value)
    };
    
    const newFormData = {
      ...localFormData,
      resultados: nuevosResultados
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso6', 'resultados', nuevosResultados);
    const errorKey = `${field}_${index}`;
    if (errors[errorKey]) {
      setErrors(prev => ({
        ...prev,
        [errorKey]: ''
      }));
    }
  };

  const agregarFila = () => {
    const nuevosResultados = [...localFormData.resultados, { 
      resultado: '', 
      nivelExito: '', 
      mediosVerificacion: '' 
    }];
    
    const newFormData = {
      ...localFormData,
      resultados: nuevosResultados
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso6', 'resultados', nuevosResultados);
  };

  const eliminarFila = (index) => {
    if (localFormData.resultados.length > 1) {
      const nuevosResultados = localFormData.resultados.filter((_, i) => i !== index);
      
      const newFormData = {
        ...localFormData,
        resultados: nuevosResultados
      };
      
      setLocalFormData(newFormData);
      updateStepFormData('form2B', 'paso6', 'resultados', nuevosResultados);
    }
  };

  // Character counters for textareas
  const getCharacterCount = (index, field) => {
    return localFormData.resultados[index]?.[field]?.length || 0;
  };

  const getError = (field, index = null) => {
    const errorKey = index !== null ? `${field}_${index}` : field;
    return errors[errorKey];
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 8. MEDICIÓN DE LOGRO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">8. MEDICIÓN DE LOGRO</h3>
          </div>
          <div className="p-6">
            {/* Introductory questions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-blue-800 font-medium mb-2">
                ¿Qué metas se propone el proyecto?
              </p>
              <p className="text-sm text-blue-800 font-medium">
                ¿Cuáles serán los medios de verificación?
              </p>
            </div>

            {/* Table for resultados esperados */}
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-bold text-gray-700 w-1/3">
                      RESULTADOS ESPERADOS
                      <p className="text-xs font-normal text-gray-600 mt-1">
                        Identifique y enuncie el resultado que espera lograr, señale breve descripción del resultado y lo que busca medir.
                      </p>
                    </th>
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-bold text-gray-700 w-1/4">
                      NIVEL DE ÉXITO ESPERADO
                      <p className="text-xs font-normal text-gray-600 mt-1">
                        Debe indicar una meta, que cuantifique (numere) el resultado esperado del proyecto.
                      </p>
                    </th>
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-bold text-gray-700 w-1/3">
                      MEDIOS DE VERIFICACIÓN
                      <p className="text-xs font-normal text-gray-600 mt-1">
                        Indicar los medios de verificación que presentará el proyecto.
                      </p>
                    </th>
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700 w-20">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {localFormData.resultados.map((resultado, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-4 py-3">
                        <textarea
                          value={resultado.resultado}
                          onChange={(e) => handleResultadoChange(index, 'resultado', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none resize-none ${
                            getError('resultado', index) ? 'bg-red-50' : ''
                          }`}
                          rows="3"
                          placeholder="Describa el resultado esperado..."
                          maxLength={300}
                          style={{ color: "#000" }}
                        />
                        {getError('resultado', index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError('resultado', index)}
                          </div>
                        )}
                        <div className="text-right text-xs text-gray-500 mt-1">
                          {getCharacterCount(index, 'resultado')}/300
                        </div>
                      </td>
                      <td className="border border-gray-300 px-4 py-3">
                        <textarea
                          value={resultado.nivelExito}
                          onChange={(e) => handleResultadoChange(index, 'nivelExito', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none resize-none ${
                            getError('nivelExito', index) ? 'bg-red-50' : ''
                          }`}
                          rows="3"
                          placeholder="Meta cuantificable..."
                          maxLength={200}
                          style={{ color: "#000" }}
                        />
                        {getError('nivelExito', index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError('nivelExito', index)}
                          </div>
                        )}
                        <div className="text-right text-xs text-gray-500 mt-1">
                          {getCharacterCount(index, 'nivelExito')}/200
                        </div>
                      </td>
                      <td className="border border-gray-300 px-4 py-3">
                        <textarea
                          value={resultado.mediosVerificacion}
                          onChange={(e) => handleResultadoChange(index, 'mediosVerificacion', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none resize-none ${
                            getError('mediosVerificacion', index) ? 'bg-red-50' : ''
                          }`}
                          rows="3"
                          placeholder="Medios de verificación..."
                          maxLength={300}
                          style={{ color: "#000" }}
                        />
                        {getError('mediosVerificacion', index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError('mediosVerificacion', index)}
                          </div>
                        )}
                        <div className="text-right text-xs text-gray-500 mt-1">
                          {getCharacterCount(index, 'mediosVerificacion')}/300
                        </div>
                      </td>
                      <td className="border border-gray-300 px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => eliminarFila(index)}
                          className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-sm disabled:bg-gray-300 disabled:cursor-not-allowed"
                          disabled={localFormData.resultados.length === 1}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add row button */}
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={agregarFila}
                className="bg-green-500 hover:bg-green-600 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                + Agregar otra fila
              </button>
            </div>
          </div>
        </div>

      
        <div className="text-center text-gray-600 text-sm">
          <p>Use los botones "Siguiente" y "Atrás" en la parte inferior del formulario para navegar</p>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B6;