import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B2 = () => {
  const navigate = useNavigate();

  // State for form data
  const [formData, setFormData] = useState({
    objetivoGeneral: '',
    objetivosEspecificos: ['', '', ''] // Array for 3 specific objectives
  });

  const [errors, setErrors] = useState({
    objetivoGeneral: '',
    objetivosEspecificos: ['', '', '']
  });

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateForm = () => {
    const newErrors = {
      objetivoGeneral: '',
      objetivosEspecificos: ['', '', '']
    };

    let isValid = true;

    // Validate objetivo general
    if (!formData.objetivoGeneral.trim()) {
      newErrors.objetivoGeneral = 'El objetivo general es obligatorio';
      isValid = false;
    } else if (formData.objetivoGeneral.trim().length < 20) {
      newErrors.objetivoGeneral = 'El objetivo general debe tener al menos 20 caracteres';
      isValid = false;
    } else if (formData.objetivoGeneral.trim().length > 500) {
      newErrors.objetivoGeneral = 'El objetivo general no puede exceder los 500 caracteres';
      isValid = false;
    }

    // Validate objetivos específicos
    let hasAtLeastOneSpecificObjective = false;
    
    formData.objetivosEspecificos.forEach((obj, index) => {
      if (obj.trim()) {
        hasAtLeastOneSpecificObjective = true;
        
        if (obj.trim().length < 15) {
          newErrors.objetivosEspecificos[index] = 'El objetivo específico debe tener al menos 15 caracteres';
          isValid = false;
        } else if (obj.trim().length > 300) {
          newErrors.objetivosEspecificos[index] = 'El objetivo específico no puede exceder los 300 caracteres';
          isValid = false;
        }
      }
    });

    if (!hasAtLeastOneSpecificObjective) {
      newErrors.objetivosEspecificos[0] = 'Debe completar al menos un objetivo específico';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleInputChange = (field, value, index = null) => {
    const cleanedValue = validateText(value);
    
    if (field === 'objetivoGeneral') {
      setFormData(prev => ({
        ...prev,
        [field]: cleanedValue
      }));

      // Clear error when user starts typing
      if (errors[field]) {
        setErrors(prev => ({
          ...prev,
          [field]: ''
        }));
      }
    } else if (field === 'objetivosEspecificos' && index !== null) {
      const newObjetivos = [...formData.objetivosEspecificos];
      newObjetivos[index] = cleanedValue;
      
      setFormData(prev => ({
        ...prev,
        objetivosEspecificos: newObjetivos
      }));

      // Clear error for this specific objective
      if (errors.objetivosEspecificos[index]) {
        const newErrorsObj = [...errors.objetivosEspecificos];
        newErrorsObj[index] = '';
        setErrors(prev => ({
          ...prev,
          objetivosEspecificos: newErrorsObj
        }));
      }
    }
  };

  const handleSiguiente = () => {
    if (validateForm()) {
      // Prepare data for backend
      const submissionData = {
        objetivosProyecto: {
          objetivoGeneral: formData.objetivoGeneral.trim(),
          objetivosEspecificos: formData.objetivosEspecificos
            .map(obj => obj.trim())
            .filter(obj => obj !== ''), // Remove empty objectives
          timestamp: new Date().toISOString()
        }
      };

      // Save to localStorage (temporary - replace with actual API call)
      const existingData = JSON.parse(localStorage.getItem('form2b_paso1') || '{}');
      const allData = { ...existingData, ...submissionData };
      localStorage.setItem('form2b_paso2', JSON.stringify(allData));
      
      console.log('Form data ready for backend:', submissionData);
      navigate('/form2b/paso3');
    }
  };

  const handleAtras = () => {
    navigate('/form2b/paso1');
  };

  // Character counters
  const characterCounts = {
    objetivoGeneral: formData.objetivoGeneral.length,
    objetivosEspecificos: formData.objetivosEspecificos.map(obj => obj.length)
  };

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
                value={formData.objetivoGeneral}
                onChange={(e) => handleInputChange('objetivoGeneral', e.target.value)}
                className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                  errors.objetivoGeneral ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Describa el objetivo general del proyecto..."
                maxLength={500}
              />
              <div className="flex justify-between mt-1">
                <span className="text-red-500 text-sm">{errors.objetivoGeneral}</span>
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
                  value={formData.objetivosEspecificos[0]}
                  onChange={(e) => handleInputChange('objetivosEspecificos', e.target.value, 0)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.objetivosEspecificos[0] ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa el primer objetivo específico..."
                  maxLength={300}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.objetivosEspecificos[0]}</span>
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
                  value={formData.objetivosEspecificos[1]}
                  onChange={(e) => handleInputChange('objetivosEspecificos', e.target.value, 1)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.objetivosEspecificos[1] ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa el segundo objetivo específico..."
                  maxLength={300}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.objetivosEspecificos[1]}</span>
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
                  value={formData.objetivosEspecificos[2]}
                  onChange={(e) => handleInputChange('objetivosEspecificos', e.target.value, 2)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.objetivosEspecificos[2] ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa el tercer objetivo específico..."
                  maxLength={300}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.objetivosEspecificos[2]}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.objetivosEspecificos[2]}/300 caracteres
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Buttons */}
        <div className="grid grid-cols-2 gap-4 mt-10">
          {/* Atrás Button */}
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

          {/* Siguiente Button */}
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

export default Formulario2B2;