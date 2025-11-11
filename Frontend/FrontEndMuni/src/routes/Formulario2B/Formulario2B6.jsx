import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B6 = () => {
  const navigate = useNavigate();
  
  // State for form data
  const [formData, setFormData] = useState({
    resultados: Array(5).fill({
      resultado: '',
      nivelExito: '',
      mediosVerificacion: ''
    })
  });

  const [errors, setErrors] = useState({
    resultados: Array(5).fill({
      resultado: '',
      nivelExito: '',
      mediosVerificacion: ''
    })
  });

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateForm = () => {
    const newErrors = {
      resultados: Array(formData.resultados.length).fill({
        resultado: '',
        nivelExito: '',
        mediosVerificacion: ''
      })
    };

    let isValid = true;
    let hasAtLeastOneResult = false;
    let hasCompleteResults = true;

    // Validate resultados
    formData.resultados.forEach((resultado, index) => {
      // Check if this result has any data
      const hasData = resultado.resultado.trim() || resultado.nivelExito.trim() || 
                     resultado.mediosVerificacion.trim();

      if (hasData) {
        hasAtLeastOneResult = true;

        // Validate resultado description
        if (!resultado.resultado.trim()) {
          newErrors.resultados[index].resultado = 'La descripción del resultado es obligatoria';
          isValid = false;
          hasCompleteResults = false;
        } else if (resultado.resultado.trim().length < 10) {
          newErrors.resultados[index].resultado = 'La descripción debe tener al menos 10 caracteres';
          isValid = false;
        } else if (resultado.resultado.trim().length > 300) {
          newErrors.resultados[index].resultado = 'La descripción no puede exceder los 300 caracteres';
          isValid = false;
        }

        // Validate nivel de éxito
        if (!resultado.nivelExito.trim()) {
          newErrors.resultados[index].nivelExito = 'El nivel de éxito es obligatorio';
          isValid = false;
          hasCompleteResults = false;
        } else if (resultado.nivelExito.trim().length < 5) {
          newErrors.resultados[index].nivelExito = 'El nivel de éxito debe tener al menos 5 caracteres';
          isValid = false;
        } else if (resultado.nivelExito.trim().length > 200) {
          newErrors.resultados[index].nivelExito = 'El nivel de éxito no puede exceder los 200 caracteres';
          isValid = false;
        }

        // Validate medios de verificación
        if (!resultado.mediosVerificacion.trim()) {
          newErrors.resultados[index].mediosVerificacion = 'Los medios de verificación son obligatorios';
          isValid = false;
          hasCompleteResults = false;
        } else if (resultado.mediosVerificacion.trim().length < 10) {
          newErrors.resultados[index].mediosVerificacion = 'Los medios de verificación deben tener al menos 10 caracteres';
          isValid = false;
        } else if (resultado.mediosVerificacion.trim().length > 300) {
          newErrors.resultados[index].mediosVerificacion = 'Los medios de verificación no pueden exceder los 300 caracteres';
          isValid = false;
        }
      }
    });

    if (!hasAtLeastOneResult) {
      newErrors.resultados[0].resultado = 'Debe completar al menos un resultado esperado';
      isValid = false;
    } else if (!hasCompleteResults) {
      // If user started filling a row but didn't complete it
      newErrors.resultados[0].resultado = 'Debe completar todos los campos para cada resultado';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Expose validation function to parent layout
  useEffect(() => {
    window.validateStep6 = validateForm;
    
    return () => {
      delete window.validateStep6;
    };
  }, [formData]);

  const handleResultadoChange = (index, field, value) => {
    const nuevosResultados = [...formData.resultados];
    
    nuevosResultados[index] = {
      ...nuevosResultados[index],
      [field]: validateText(value)
    };
    
    setFormData(prev => ({
      ...prev,
      resultados: nuevosResultados
    }));

    // Clear errors for this field
    if (errors.resultados[index] && errors.resultados[index][field]) {
      const newErrors = [...errors.resultados];
      newErrors[index] = {
        ...newErrors[index],
        [field]: ''
      };
      setErrors(prev => ({
        ...prev,
        resultados: newErrors
      }));
    }
  };

  const agregarFila = () => {
    setFormData(prev => ({
      ...prev,
      resultados: [...prev.resultados, { resultado: '', nivelExito: '', mediosVerificacion: '' }]
    }));

    // Add empty error object for new row
    setErrors(prev => ({
      ...prev,
      resultados: [...prev.resultados, { resultado: '', nivelExito: '', mediosVerificacion: '' }]
    }));
  };

  const eliminarFila = (index) => {
    if (formData.resultados.length > 1) {
      setFormData(prev => ({
        ...prev,
        resultados: prev.resultados.filter((_, i) => i !== index)
      }));

      // Remove error object for deleted row
      setErrors(prev => ({
        ...prev,
        resultados: prev.resultados.filter((_, i) => i !== index)
      }));
    }
  };

  const handleSiguiente = () => {
    if (validateForm()) {
      // Prepare data for backend - filter out empty results
      const resultadosFiltrados = formData.resultados
        .map((resultado, index) => ({
          ...resultado,
          numero: index + 1
        }))
        .filter(resultado => 
          resultado.resultado.trim() && 
          resultado.nivelExito.trim() && 
          resultado.mediosVerificacion.trim()
        );

      const submissionData = {
        medicionLogro: {
          resultados: resultadosFiltrados,
          timestamp: new Date().toISOString()
        }
      };

      // Save to localStorage (temporary - replace with actual API call)
      const existingData = JSON.parse(localStorage.getItem('form2b_paso5') || '{}');
      const allData = { ...existingData, ...submissionData };
      localStorage.setItem('form2b_paso6', JSON.stringify(allData));
      
      console.log('Form data ready for backend:', submissionData);
      navigate('/form2b/paso7');
    }
  };

  const handleAtras = () => {
    navigate('/form2b/paso5');
  };

  // Character counters for textareas
  const getCharacterCount = (index, field) => {
    return formData.resultados[index]?.[field]?.length || 0;
  };

  return (
    <div data-step-validation="validateStep6" className="p-8">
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
                  {formData.resultados.map((resultado, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-4 py-3">
                        <textarea
                          value={resultado.resultado}
                          onChange={(e) => handleResultadoChange(index, 'resultado', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black resize-none ${
                            errors.resultados[index]?.resultado ? 'bg-red-50' : ''
                          }`}
                          rows="3"
                          placeholder="Describa el resultado esperado..."
                          maxLength={300}
                        />
                        {errors.resultados[index]?.resultado && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.resultados[index].resultado}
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
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black resize-none ${
                            errors.resultados[index]?.nivelExito ? 'bg-red-50' : ''
                          }`}
                          rows="3"
                          placeholder="Meta cuantificable..."
                          maxLength={200}
                        />
                        {errors.resultados[index]?.nivelExito && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.resultados[index].nivelExito}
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
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black resize-none ${
                            errors.resultados[index]?.mediosVerificacion ? 'bg-red-50' : ''
                          }`}
                          rows="3"
                          placeholder="Medios de verificación..."
                          maxLength={300}
                        />
                        {errors.resultados[index]?.mediosVerificacion && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.resultados[index].mediosVerificacion}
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
                          disabled={formData.resultados.length === 1}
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

        {/* Navigation Buttons */}
        <div className="grid grid-cols-2 gap-4 mt-10">
          <button
            onClick={handleAtras}
            className={`w-full relative py-2.5 px-5 rounded-lg font-medium group overflow-hidden border border-gray-300 ${styles.gradientBorderYellow}`}
            type="button"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-yellow-500 to-yellow-600 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
            <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
            <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
              Atrás
            </span>
          </button>

          <button
            onClick={handleSiguiente}
            className={`w-full relative py-2.5 px-5 rounded-lg font-medium group overflow-hidden ${styles.gradientBorder}`}
            type="button"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
            <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
            <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
              Siguiente
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B6;