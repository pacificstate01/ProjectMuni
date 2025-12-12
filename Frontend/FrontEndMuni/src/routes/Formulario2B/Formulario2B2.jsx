import React, { useState, useEffect } from 'react';
import { useForm } from "../../context/numero_context";
import { useNavigate, useOutletContext } from "react-router-dom";
const Formulario2B2 = () => {
  const { updateStepFormData, getFormData } = useForm();
  
  
  const existingData = getFormData('form2B').paso2;
  const { concursoId } = useOutletContext();
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    objetivoGeneral: '',
    objetivosEspecificos: ['', '', ''], 
    ...existingData.formData 
  });
  
  useEffect(() => {
      if (concursoId) {
        console.log("Concurso ID in Formulario2B2:", concursoId);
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
    let hasAtLeastOneSpecificObjective = false;
    
    localFormData.objetivosEspecificos.forEach((obj, index) => {
      if (obj.trim()) {
        hasAtLeastOneSpecificObjective = true;
        
        if (obj.trim().length < 15) {
          newErrors[`objetivoEspecifico_${index}`] = 'El objetivo específico debe tener al menos 15 caracteres';
        } else if (obj.trim().length > 300) {
          newErrors[`objetivoEspecifico_${index}`] = 'El objetivo específico no puede exceder los 300 caracteres';
        }
      }
    });

    if (!hasAtLeastOneSpecificObjective) {
      newErrors.objetivoEspecifico_0 = 'Debe completar al menos un objetivo específico';
    }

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
    objetivoGeneral: localFormData.objetivoGeneral.length,
    objetivosEspecificos: localFormData.objetivosEspecificos.map(obj => obj.length)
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
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">OBJETIVO GENERAL</h4>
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
            </div>

            {/* OBJETIVOS ESPECÍFICOS */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">OBJETIVOS ESPECÍFICOS</h4>
              <p className="text-sm text-gray-600 mb-3 italic">
                Describa acciones concretas mediante las cuales se logrará alcanzar el objetivo general. Los objetivos específicos deben permitir la concreción del objetivo general, deben ser concretos y medibles. Así mismo deben estar alineados con el problema planteado.
              </p>
              <p className="text-sm text-gray-600 mb-4 italic">
                Es necesario que cada objetivo específico enunciado tenga asociada una acción en la sección Actividades.
              </p>
              
              {/* Objective 1 */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Objetivo Específico 1:
                </label>
                <textarea
                  rows={3}
                  value={localFormData.objetivosEspecificos[0]}
                  onChange={(e) => handleInputChange('objetivosEspecificos', e.target.value, 0)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError('objetivoEspecifico_0') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa el primer objetivo específico..."
                  maxLength={300}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('objetivoEspecifico_0')}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.objetivosEspecificos[0]}/300 caracteres
                  </span>
                </div>
              </div>

              {/* Objective 2 */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Objetivo Específico 2:
                </label>
                <textarea
                  rows={3}
                  value={localFormData.objetivosEspecificos[1]}
                  onChange={(e) => handleInputChange('objetivosEspecificos', e.target.value, 1)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError('objetivoEspecifico_1') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa el segundo objetivo específico..."
                  maxLength={300}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('objetivoEspecifico_1')}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.objetivosEspecificos[1]}/300 caracteres
                  </span>
                </div>
              </div>

              {/* Objective 3 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Objetivo Específico 3:
                </label>
                <textarea
                  rows={3}
                  value={localFormData.objetivosEspecificos[2]}
                  onChange={(e) => handleInputChange('objetivosEspecificos', e.target.value, 2)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError('objetivoEspecifico_2') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa el tercer objetivo específico..."
                  maxLength={300}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('objetivoEspecifico_2')}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.objetivosEspecificos[2]}/300 caracteres
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Note: Navigation buttons are now handled by the parent Form2BLayout */}
        <div className="text-center text-gray-600 text-sm">
          <p>Use los botones "Siguiente" y "Atrás" en la parte inferior del formulario para navegar</p>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B2;