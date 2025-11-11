import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B4 = () => {
  const navigate = useNavigate();
  
  // State for form data
  const [formData, setFormData] = useState({
    organizacionSinSede: '',
    criterioSeleccionado: '',
    definicionDiagnostico: '',
    accionesInclusion: { accion1: '', accion2: '' },
    accionGenero: '',
    accionesAmbiental: { medida: '', accion: '' }
  });

  const [errors, setErrors] = useState({
    organizacionSinSede: '',
    criterioSeleccionado: '',
    definicionDiagnostico: '',
    accionesInclusion: { accion1: '', accion2: '' },
    accionGenero: '',
    accionesAmbiental: { medida: '', accion: '' }
  });

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateForm = () => {
    const newErrors = {
      organizacionSinSede: '',
      criterioSeleccionado: '',
      definicionDiagnostico: '',
      accionesInclusion: { accion1: '', accion2: '' },
      accionGenero: '',
      accionesAmbiental: { medida: '', accion: '' }
    };

    let isValid = true;

    // Validate organización sin sede (optional but with length limits)
    if (formData.organizacionSinSede.trim().length > 1000) {
      newErrors.organizacionSinSede = 'La descripción no puede exceder los 1000 caracteres';
      isValid = false;
    }

    // Validate criterio seleccionado
    if (!formData.criterioSeleccionado) {
      newErrors.criterioSeleccionado = 'Debe seleccionar al menos un criterio de selección';
      isValid = false;
    }

    // Validate fields based on selected criteria
    if (formData.criterioSeleccionado === 'originalidad') {
      if (!formData.definicionDiagnostico.trim()) {
        newErrors.definicionDiagnostico = 'La definición del diagnóstico es obligatoria para el criterio de originalidad';
        isValid = false;
      } else if (formData.definicionDiagnostico.trim().length < 30) {
        newErrors.definicionDiagnostico = 'La definición debe tener al menos 30 caracteres';
        isValid = false;
      } else if (formData.definicionDiagnostico.trim().length > 1000) {
        newErrors.definicionDiagnostico = 'La definición no puede exceder los 1000 caracteres';
        isValid = false;
      }
    }

    if (formData.criterioSeleccionado === 'inclusion') {
      if (!formData.accionesInclusion.accion1.trim()) {
        newErrors.accionesInclusion.accion1 = 'La primera acción de inclusión es obligatoria';
        isValid = false;
      } else if (formData.accionesInclusion.accion1.trim().length < 20) {
        newErrors.accionesInclusion.accion1 = 'La acción debe tener al menos 20 caracteres';
        isValid = false;
      } else if (formData.accionesInclusion.accion1.trim().length > 500) {
        newErrors.accionesInclusion.accion1 = 'La acción no puede exceder los 500 caracteres';
        isValid = false;
      }

      if (!formData.accionesInclusion.accion2.trim()) {
        newErrors.accionesInclusion.accion2 = 'La segunda acción de inclusión es obligatoria';
        isValid = false;
      } else if (formData.accionesInclusion.accion2.trim().length < 20) {
        newErrors.accionesInclusion.accion2 = 'La acción debe tener al menos 20 caracteres';
        isValid = false;
      } else if (formData.accionesInclusion.accion2.trim().length > 500) {
        newErrors.accionesInclusion.accion2 = 'La acción no puede exceder los 500 caracteres';
        isValid = false;
      }
    }

    if (formData.criterioSeleccionado === 'genero') {
      if (!formData.accionGenero.trim()) {
        newErrors.accionGenero = 'La acción con enfoque de género es obligatoria';
        isValid = false;
      } else if (formData.accionGenero.trim().length < 20) {
        newErrors.accionGenero = 'La acción debe tener al menos 20 caracteres';
        isValid = false;
      } else if (formData.accionGenero.trim().length > 500) {
        newErrors.accionGenero = 'La acción no puede exceder los 500 caracteres';
        isValid = false;
      }
    }

    if (formData.criterioSeleccionado === 'ambiental') {
      if (!formData.accionesAmbiental.medida.trim()) {
        newErrors.accionesAmbiental.medida = 'La medida de reducción de impacto ambiental es obligatoria';
        isValid = false;
      } else if (formData.accionesAmbiental.medida.trim().length < 20) {
        newErrors.accionesAmbiental.medida = 'La medida debe tener al menos 20 caracteres';
        isValid = false;
      } else if (formData.accionesAmbiental.medida.trim().length > 500) {
        newErrors.accionesAmbiental.medida = 'La medida no puede exceder los 500 caracteres';
        isValid = false;
      }

      if (!formData.accionesAmbiental.accion.trim()) {
        newErrors.accionesAmbiental.accion = 'La acción de promoción ambiental es obligatoria';
        isValid = false;
      } else if (formData.accionesAmbiental.accion.trim().length < 20) {
        newErrors.accionesAmbiental.accion = 'La acción debe tener al menos 20 caracteres';
        isValid = false;
      } else if (formData.accionesAmbiental.accion.trim().length > 500) {
        newErrors.accionesAmbiental.accion = 'La acción no puede exceder los 500 caracteres';
        isValid = false;
      }
    }

    setErrors(newErrors);
    return isValid;
  };

  // Expose validation function to parent layout
  useEffect(() => {
    window.validateStep4 = validateForm;
    
    return () => {
      delete window.validateStep4;
    };
  }, [formData]);

  const handleInputChange = (field, value, subField = null) => {
    const cleanedValue = validateText(value);
    
    if (subField) {
      // For nested objects like accionesInclusion and accionesAmbiental
      setFormData(prev => ({
        ...prev,
        [field]: {
          ...prev[field],
          [subField]: cleanedValue
        }
      }));

      // Clear nested errors
      if (errors[field] && errors[field][subField]) {
        setErrors(prev => ({
          ...prev,
          [field]: {
            ...prev[field],
            [subField]: ''
          }
        }));
      }
    } else {
      // For regular fields
      setFormData(prev => ({
        ...prev,
        [field]: cleanedValue
      }));

      // Clear errors
      if (errors[field]) {
        setErrors(prev => ({
          ...prev,
          [field]: ''
        }));
      }
    }
  };

  const handleCriterioChange = (criterio) => {
    setFormData(prev => ({
      ...prev,
      criterioSeleccionado: criterio
    }));

    // Clear criterio error when user selects one
    if (errors.criterioSeleccionado) {
      setErrors(prev => ({
        ...prev,
        criterioSeleccionado: ''
      }));
    }
  };

  const handleSiguiente = () => {
    if (validateForm()) {
      // Prepare data for backend
      const submissionData = {
        criteriosSeleccion: {
          organizacionSinSede: formData.organizacionSinSede.trim(),
          criterioSeleccionado: formData.criterioSeleccionado,
          detallesCriterio: {
            ...(formData.criterioSeleccionado === 'originalidad' && {
              definicionDiagnostico: formData.definicionDiagnostico.trim()
            }),
            ...(formData.criterioSeleccionado === 'inclusion' && {
              accionesInclusion: {
                accion1: formData.accionesInclusion.accion1.trim(),
                accion2: formData.accionesInclusion.accion2.trim()
              }
            }),
            ...(formData.criterioSeleccionado === 'genero' && {
              accionGenero: formData.accionGenero.trim()
            }),
            ...(formData.criterioSeleccionado === 'ambiental' && {
              accionesAmbiental: {
                medida: formData.accionesAmbiental.medida.trim(),
                accion: formData.accionesAmbiental.accion.trim()
              }
            })
          },
          timestamp: new Date().toISOString()
        }
      };

      // Save to localStorage (temporary - replace with actual API call)
      const existingData = JSON.parse(localStorage.getItem('form2b_paso3') || '{}');
      const allData = { ...existingData, ...submissionData };
      localStorage.setItem('form2b_paso4', JSON.stringify(allData));
      
      console.log('Form data ready for backend:', submissionData);
      navigate('/form2b/paso5');
    }
  };

  const handleAtras = () => {
    navigate('/form2b/paso3');
  };

  // Character counters
  const characterCounts = {
    organizacionSinSede: formData.organizacionSinSede.length,
    definicionDiagnostico: formData.definicionDiagnostico.length,
    accionGenero: formData.accionGenero.length,
    inclusionAccion1: formData.accionesInclusion.accion1.length,
    inclusionAccion2: formData.accionesInclusion.accion2.length,
    ambientalMedida: formData.accionesAmbiental.medida.length,
    ambientalAccion: formData.accionesAmbiental.accion.length
  };

  return (
    <div data-step-validation="validateStep4" className="p-8">
      <div className="space-y-8">
        {/* 4. Organización sin sede en Arica */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">4. ORGANIZACIÓN SIN SEDE EN ARICA</h3>
          </div>
          <div className="p-6">
            <p className="text-gray-700 mb-4">
              <strong>Si la organización no cuenta con sede en la comuna de Arica:</strong> indicar cómo los resultados del proyecto beneficiarán a los habitantes de la comuna de Arica.
            </p>
            <textarea
              rows={4}
              value={formData.organizacionSinSede}
              onChange={(e) => handleInputChange('organizacionSinSede', e.target.value)}
              className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                errors.organizacionSinSede ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Describa cómo el proyecto beneficiará a los habitantes de Arica si la organización no tiene sede en la comuna..."
              maxLength={1000}
            />
            <div className="flex justify-between mt-1">
              <span className="text-red-500 text-sm">{errors.organizacionSinSede}</span>
              <span className="text-gray-500 text-sm">
                {characterCounts.organizacionSinSede}/1000 caracteres
              </span>
            </div>
          </div>
        </div>

        {/* 5. Criterios de selección */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">5. CRITERIOS DE SELECCIÓN</h3>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-700 font-medium">
              SELECCIONE ENTRE LOS SIGUIENTES CRITERIOS, AQUEL QUE SEA MÁS PERTINENTE EN RELACIÓN AL OBJETIVO Y DESARROLLO DEL PROYECTO:
            </p>

            {errors.criterioSeleccionado && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <span className="text-red-600 text-sm font-medium">{errors.criterioSeleccionado}</span>
              </div>
            )}

            {/* Originalidad e innovación */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="originalidad"
                  checked={formData.criterioSeleccionado === 'originalidad'}
                  onChange={() => handleCriterioChange('originalidad')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Originalidad e innovación</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Se evalúa la creatividad en la forma de abordar la problemática que atiende el proyecto, desde la definición del diagnóstico hasta las actividades que se proponen.
                  </p>
                  <div className="mt-2 space-y-1 text-sm text-gray-700">
                    <p>• ¿El proyecto da una solución que constituye un cambio de paradigma?</p>
                    <p>• ¿Se trata de una experiencia única o diferente de lo actuado anteriormente?</p>
                    <p>• ¿Se aplica en la solución las mejores prácticas de gestión social y tecnológica existentes en el ámbito abordado?</p>
                  </div>
                  
                  {formData.criterioSeleccionado === 'originalidad' && (
                    <div className="mt-4">
                      <label className="block text-sm font-bold text-gray-700 mb-2">
                        Definición del diagnóstico:
                      </label>
                      <textarea
                        rows={4}
                        value={formData.definicionDiagnostico}
                        onChange={(e) => handleInputChange('definicionDiagnostico', e.target.value)}
                        className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                          errors.definicionDiagnostico ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="Describa cómo aborda la problemática desde el diagnóstico hasta las actividades propuestas, destacando la creatividad, innovación y mejores prácticas aplicadas..."
                        maxLength={1000}
                      />
                      <div className="flex justify-between mt-1">
                        <span className="text-red-500 text-sm">{errors.definicionDiagnostico}</span>
                        <span className="text-gray-500 text-sm">
                          {characterCounts.definicionDiagnostico}/1000 caracteres
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>

            {/* Inclusión */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="inclusion"
                  checked={formData.criterioSeleccionado === 'inclusion'}
                  onChange={() => handleCriterioChange('inclusion')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Inclusión</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos dos acciones que fomenten la promoción de la inclusión social y equidad social, orientadas a la disminución de barreras, brechas o inequidades sociales respecto de las comunidades y/o personas que presenten diferentes condiciones de vulnerabilidad tanto económica como social; por ejemplo: personas en situación de discapacidad, pueblos indígenas, comunidades afrodescendientes, personas de la diversidad sexual, entre otros.
                  </p>
                  
                  {formData.criterioSeleccionado === 'inclusion' && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de inclusión 1:
                        </label>
                        <textarea
                          rows={3}
                          value={formData.accionesInclusion.accion1}
                          onChange={(e) => handleInputChange('accionesInclusion', e.target.value, 'accion1')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                            errors.accionesInclusion?.accion1 ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la primera acción de inclusión..."
                          maxLength={500}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{errors.accionesInclusion?.accion1}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.inclusionAccion1}/500 caracteres
                          </span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de inclusión 2:
                        </label>
                        <textarea
                          rows={3}
                          value={formData.accionesInclusion.accion2}
                          onChange={(e) => handleInputChange('accionesInclusion', e.target.value, 'accion2')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                            errors.accionesInclusion?.accion2 ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la segunda acción de inclusión..."
                          maxLength={500}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{errors.accionesInclusion?.accion2}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.inclusionAccion2}/500 caracteres
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>

            {/* Enfoque de género */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="genero"
                  checked={formData.criterioSeleccionado === 'genero'}
                  onChange={() => handleCriterioChange('genero')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Enfoque de género</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos una acción concreta que asegure que hombres y mujeres tengan las mismas oportunidades en el proyecto y/o proponer medidas efectivas para disminuir inequidades (discriminación, injusticias, desigualdades), brechas (la forma de cuantificar las inequidades, injusticia o discriminación), o barreras (todos aquellos obstáculos que se enfrentan para resolver las inequidades detectadas) si existieran, y concientizar con la comunidad trabajada.
                  </p>
                  
                  {formData.criterioSeleccionado === 'genero' && (
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Acción con enfoque de género:
                      </label>
                      <textarea
                        rows={3}
                        value={formData.accionGenero}
                        onChange={(e) => handleInputChange('accionGenero', e.target.value)}
                        className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                          errors.accionGenero ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="Describa la acción con enfoque de género..."
                        maxLength={500}
                      />
                      <div className="flex justify-between mt-1">
                        <span className="text-red-500 text-sm">{errors.accionGenero}</span>
                        <span className="text-gray-500 text-sm">
                          {characterCounts.accionGenero}/500 caracteres
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>

            {/* Impacto ambiental */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="ambiental"
                  checked={formData.criterioSeleccionado === 'ambiental'}
                  onChange={() => handleCriterioChange('ambiental')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Impacto ambiental</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos una medida de reducción del impacto ambiental que genere el proyecto y una respectiva acción concreta de promoción de actitudes del cuidado hacia el medio ambiente (por ejemplo, acciones de educación ambiental, uso eficiente y optimización del agua, las energías sustentables y/o prácticas de conservación y valorización del patrimonio natural).
                  </p>
                  
                  {formData.criterioSeleccionado === 'ambiental' && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Medida de reducción de impacto ambiental:
                        </label>
                        <textarea
                          rows={3}
                          value={formData.accionesAmbiental.medida}
                          onChange={(e) => handleInputChange('accionesAmbiental', e.target.value, 'medida')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                            errors.accionesAmbiental?.medida ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la medida de reducción de impacto ambiental..."
                          maxLength={500}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{errors.accionesAmbiental?.medida}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.ambientalMedida}/500 caracteres
                          </span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de promoción del cuidado ambiental:
                        </label>
                        <textarea
                          rows={3}
                          value={formData.accionesAmbiental.accion}
                          onChange={(e) => handleInputChange('accionesAmbiental', e.target.value, 'accion')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                            errors.accionesAmbiental?.accion ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la acción de promoción del cuidado ambiental..."
                          maxLength={500}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{errors.accionesAmbiental?.accion}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.ambientalAccion}/500 caracteres
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </label>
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

export default Formulario2B4;