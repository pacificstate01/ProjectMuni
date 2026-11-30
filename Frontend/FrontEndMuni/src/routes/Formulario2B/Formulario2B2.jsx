import React, { useState, useEffect } from 'react';
import { Campo } from "../../components/forms";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom";
import { Obligatorio } from "../../components/forms/Obligatorio";
const Formulario2B2 = () => {
  const { updateStepFormData, getFormData } = useForm();
  
  
  const existingData = getFormData('form2B').paso2;
  const { concursoId } = useOutletContext();
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    objetivoGeneral: '',
    objetivosEspecificos: [''], 
    ...existingData.formData 
  });
  
  useEffect(() => {
      if (concursoId) {
        setLocalFormData(prev => ({
          ...prev,
          concurso_id: concursoId
        }));
        updateStepFormData('form2B', 'paso2', 'concurso_id', concursoId);
      }
    }, [concursoId]);
    const [errors, setErrors] = useState({});

  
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
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    // Validate objetivo general
    if (!localFormData.objetivoGeneral.trim()) {
      newErrors.objetivoGeneral = 'El objetivo general es obligatorio';
    } else if (localFormData.objetivoGeneral.trim().length < 20) {
      newErrors.objetivoGeneral = 'El objetivo general debe tener al menos 20 caracteres';
    } else if (localFormData.objetivoGeneral.trim().length > 500) {
      newErrors.objetivoGeneral = 'El objetivo general no puede exceder los 500 caracteres';
    }

    // Validate objetivos específicos
    const obj0 = localFormData.objetivosEspecificos[0] || '';
    if (!obj0.trim()) {
      newErrors.objetivoEspecifico_0 = 'El primer objetivo específico es obligatorio';
    } else if (obj0.trim().length < 15) {
      newErrors.objetivoEspecifico_0 = 'El objetivo específico debe tener al menos 15 caracteres';
    } else if (obj0.trim().length > 300) {
      newErrors.objetivoEspecifico_0 = 'El objetivo específico no puede exceder los 300 caracteres';
    }

    localFormData.objetivosEspecificos.forEach((obj, index) => {
      if (index > 0 && obj.trim()) {
        if (obj.trim().length < 15) {
          newErrors[`objetivoEspecifico_${index}`] = 'El objetivo específico debe tener al menos 15 caracteres';
        } else if (obj.trim().length > 300) {
          newErrors[`objetivoEspecifico_${index}`] = 'El objetivo específico no puede exceder los 300 caracteres';
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value, index = null) => {
    const cleanedValue = validateText(value);
    
    if (field === 'objetivoGeneral') {
      const newFormData = {
        ...localFormData,
        [field]: cleanedValue
      };
      
      setLocalFormData(newFormData);
      updateStepFormData('form2B', 'paso2', field, cleanedValue);

      if (errors[field]) {
        setErrors(prev => ({
          ...prev,
          [field]: ''
        }));
      }
    } else if (field === 'objetivosEspecificos' && index !== null) {
      const newObjetivos = [...localFormData.objetivosEspecificos];
      newObjetivos[index] = cleanedValue;
      
      const newFormData = {
        ...localFormData,
        objetivosEspecificos: newObjetivos
      };
      
      setLocalFormData(newFormData);
      updateStepFormData('form2B', 'paso2', 'objetivosEspecificos', newObjetivos);


      const errorKey = `objetivoEspecifico_${index}`;
      if (errors[errorKey]) {
        setErrors(prev => ({
          ...prev,
          [errorKey]: ''
        }));
      }
    }
  };

  const characterCounts = {
    objetivoGeneral: localFormData.objetivoGeneral?.length || 0,
    objetivosEspecificos: (localFormData.objetivosEspecificos || ['']).map(obj => obj?.length || 0)
  };

  const addObjetivo = () => {
    const newObjetivos = [...(localFormData.objetivosEspecificos || ['']), ''];
    setLocalFormData(prev => ({ ...prev, objetivosEspecificos: newObjetivos }));
    updateStepFormData('form2B', 'paso2', 'objetivosEspecificos', newObjetivos);
  };

  const removeObjetivo = (index) => {
    if ((localFormData.objetivosEspecificos || []).length <= 1) return;
    const newObjetivos = localFormData.objetivosEspecificos.filter((_, i) => i !== index);
    setLocalFormData(prev => ({ ...prev, objetivosEspecificos: newObjetivos }));
    updateStepFormData('form2B', 'paso2', 'objetivosEspecificos', newObjetivos);
  };

  const getError = (field) => errors[field];

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 2. OBJETIVOS DEL PROYECTO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {/* Section Header */}
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">2. OBJETIVOS DEL PROYECTO</h3>
          </div>
          
          <div className="p-6 space-y-6">
            {/* Introductory questions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800 italic mb-2">
                ¿Cómo espera atender al problema descrito?
              </p>
              <p className="text-sm text-blue-800 italic mb-2">
                ¿Cómo se relaciona el objetivo del proyecto con los objetivos estatutarios de la organización postulante?
              </p>
              <p className="text-sm text-blue-800 italic">
                ¿De qué forma el proyecto contribuye a la independencia de la organización en sus gestiones futuras?
              </p>
            </div>

            {/* OBJETIVO GENERAL */}
            <Campo name="objetivoGeneral" className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">OBJETIVO GENERAL<Obligatorio /></h4>
              <p className="text-sm text-gray-600 mb-3 italic">
                ¿Para qué se quiere realizar? El objetivo general debe estar alineado con la problemática señalada, así mismo debe ser alcanzable, medible y concreto.
              </p>
              <textarea
                rows={4}
                value={localFormData.objetivoGeneral}
                onChange={(e) => handleInputChange('objetivoGeneral', e.target.value)}
                className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                  getError('objetivoGeneral') ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Describa el objetivo general del proyecto..."
                maxLength={500}
                style={{ color: "#000" }}
              />
              <div className="flex justify-between mt-1">
                <span className="text-red-500 text-sm">{getError('objetivoGeneral')}</span>
                <span className="text-gray-500 text-sm">
                  {characterCounts.objetivoGeneral}/500 caracteres
                </span>
              </div>
            </Campo>

            {/* OBJETIVOS ESPECÍFICOS */}
            <Campo name="objetivosEspecificos" className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">OBJETIVOS ESPECÍFICOS</h4>
              <p className="text-sm text-gray-600 mb-3 italic">
                Describa acciones concretas mediante las cuales se logrará alcanzar el objetivo general. Los objetivos específicos deben permitir la concreción del objetivo general, deben ser concretos y medibles. Así mismo deben estar alineados con el problema planteado.
              </p>
              <p className="text-sm text-gray-600 mb-4 italic">
                Es necesario que cada objetivo específico enunciado tenga asociada una acción en la sección Actividades.
              </p>
              
              {(localFormData.objetivosEspecificos || ['']).map((obj, index) => (
                <div key={index} className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Objetivo Específico {index + 1}: {index === 0 && <Obligatorio />}
                    </label>
                    {index > 0 && (
                      <button
                        type="button"
                        onClick={() => removeObjetivo(index)}
                        className="text-red-600 hover:text-red-800 text-sm font-medium"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={obj}
                    onChange={(e) => handleInputChange('objetivosEspecificos', e.target.value, index)}
                    className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical ${
                      getError(`objetivoEspecifico_${index}`) ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder={`Describa el objetivo específico ${index + 1}...`}
                    maxLength={300}
                    style={{ color: "#000" }}
                  />
                  <div className="flex justify-between mt-1">
                    <span className="text-red-500 text-sm">{getError(`objetivoEspecifico_${index}`)}</span>
                    <span className="text-gray-500 text-sm">{obj?.length || 0}/300 caracteres</span>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addObjetivo}
                className="text-green-700 hover:text-white border border-green-700 hover:bg-green-800 focus:ring-4 focus:outline-none focus:ring-green-300 font-medium rounded-lg text-sm px-5 py-2.5"
              >
                + Agregar Objetivo Específico
              </button>
            </Campo>
          </div>
        </div>
        <div className="text-center text-gray-600 text-sm">
          <p>Use los botones "Siguiente" y "Atrás" en la parte inferior del formulario para navegar</p>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B2;