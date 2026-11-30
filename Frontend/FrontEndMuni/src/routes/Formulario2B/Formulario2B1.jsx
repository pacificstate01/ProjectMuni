import React, { useState, useEffect } from 'react';
import { Campo } from "../../components/forms";
import { useOutletContext } from "react-router-dom";
import { useForm } from "../../context/numero_context";
import { Obligatorio } from "../../components/forms/Obligatorio";

const Formulario2B1 = () => {
  const { updateStepFormData, getFormData } = useForm();
  
  const { concursoId } = useOutletContext();
  const existingData = getFormData('form2B').paso1;

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    titulo: '',
    pregunta1: '',
    pregunta2: '',
    pregunta3: '',
    pregunta4: '',
    informacionRelevante: '',
    ...existingData.formData 
  });
  useEffect(() => {
    if (concursoId) {
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));
      updateStepFormData('form2B', 'paso1', 'concurso_id', concursoId);
    }
  }, [concursoId]);
  
  const [errors, setErrors] = useState({});

  
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso1') {
        const isValid = validateForm();
        
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso1',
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

 
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    // Validate título
    if (!localFormData.titulo.trim()) {
      newErrors.titulo = 'El título es obligatorio';
    } else if (localFormData.titulo.trim().length < 10) {
      newErrors.titulo = 'El título debe tener al menos 10 caracteres';
    } else if (localFormData.titulo.trim().length > 200) {
      newErrors.titulo = 'El título no puede exceder los 200 caracteres';
    }

    // Validate each question field
    const questionFields = [
      { key: 'pregunta1', label: 'Pregunta 1', min: 30, max: 500 },
      { key: 'pregunta2', label: 'Pregunta 2', min: 30, max: 500 },
      { key: 'pregunta3', label: 'Pregunta 3', min: 30, max: 500 },
      { key: 'pregunta4', label: 'Pregunta 4', min: 30, max: 500 },
    ];
    questionFields.forEach(({ key, label, min, max }) => {
      if (!localFormData[key]?.trim()) {
        newErrors[key] = `${label} es obligatoria`;
      } else if (localFormData[key].trim().length < min) {
        newErrors[key] = `Debe tener al menos ${min} caracteres`;
      } else if (localFormData[key].trim().length > max) {
        newErrors[key] = `No puede exceder los ${max} caracteres`;
      }
    });

    // Validate información relevante (optional but with length limits)
    if (localFormData.informacionRelevante?.trim().length > 1500) {
      newErrors.informacionRelevante = 'La información relevante no puede exceder los 1500 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value) => {
    const cleanedValue = validateText(value);
    
    const newFormData = {
      ...localFormData,
      [field]: cleanedValue
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso1', field, cleanedValue);

   
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

 
  const characterCounts = {
    titulo: localFormData.titulo?.length || 0,
    pregunta1: localFormData.pregunta1?.length || 0,
    pregunta2: localFormData.pregunta2?.length || 0,
    pregunta3: localFormData.pregunta3?.length || 0,
    pregunta4: localFormData.pregunta4?.length || 0,
    informacionRelevante: localFormData.informacionRelevante?.length || 0
  };

  const getError = (field) => errors[field];

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* I. PROGRAMA O PROYECTO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {/* Section Header */}
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">I. PROGRAMA O PROYECTO</h3>
          </div>
          
          <div className="p-6 space-y-6">
            {/* 1. TÍTULO */}
            <Campo name="titulo">
              <label className="block text-sm font-bold text-gray-700 mb-2">
                1. TÍTULO:<Obligatorio />
              </label>
              <input
                type="text"
                value={localFormData.titulo}
                onChange={(e) => handleInputChange('titulo', e.target.value)}
                className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  getError('titulo') ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Ingrese el título del programa o proyecto"
                maxLength={200}
                style={{ color: "#000" }}
              />
              <div className="flex justify-between mt-1">
                <span className="text-red-500 text-sm">{getError('titulo')}</span>
                <span className="text-gray-500 text-sm">
                  {characterCounts.titulo}/200 caracteres
                </span>
              </div>
            </Campo>

            {/* 2. DESCRIPCIÓN Y JUSTIFICACIÓN DEL PROBLEMA */}
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-gray-700">
                2. DESCRIPCIÓN Y JUSTIFICACIÓN DEL PROBLEMA:
              </h4>
              
              {/* Question 1 */}
              <Campo name="pregunta1" className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ¿Cuál es o son los problemas que busca resolver a través de su proyecto?<Obligatorio />
                </label>
                <textarea
                  rows={3}
                  value={localFormData.pregunta1}
                  onChange={(e) => handleInputChange('pregunta1', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical ${
                    getError('pregunta1') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa los problemas que busca resolver..."
                  maxLength={500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('pregunta1')}</span>
                  <span className="text-gray-500 text-sm">{characterCounts.pregunta1}/500</span>
                </div>
              </Campo>

              {/* Question 2 */}
              <Campo name="pregunta2" className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ¿De qué forma el problema afecta al público objetivo?<Obligatorio />
                </label>
                <textarea
                  rows={3}
                  value={localFormData.pregunta2}
                  onChange={(e) => handleInputChange('pregunta2', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical ${
                    getError('pregunta2') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Explique cómo afecta al público objetivo..."
                  maxLength={500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('pregunta2')}</span>
                  <span className="text-gray-500 text-sm">{characterCounts.pregunta2}/500</span>
                </div>
              </Campo>

              {/* Question 3 */}
              <Campo name="pregunta3" className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ¿Por qué resulta importante ejecutar el proyecto para abordar el problema?<Obligatorio />
                </label>
                <textarea
                  rows={3}
                  value={localFormData.pregunta3}
                  onChange={(e) => handleInputChange('pregunta3', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical ${
                    getError('pregunta3') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Justifique la importancia del proyecto..."
                  maxLength={500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('pregunta3')}</span>
                  <span className="text-gray-500 text-sm">{characterCounts.pregunta3}/500</span>
                </div>
              </Campo>

              {/* Question 4 */}
              <Campo name="pregunta4" className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ¿Qué ocurre si no se implementa?<Obligatorio />
                </label>
                <textarea
                  rows={3}
                  value={localFormData.pregunta4}
                  onChange={(e) => handleInputChange('pregunta4', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical ${
                    getError('pregunta4') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa las consecuencias de no implementar el proyecto..."
                  maxLength={500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('pregunta4')}</span>
                  <span className="text-gray-500 text-sm">{characterCounts.pregunta4}/500</span>
                </div>
              </Campo>
              
              {/* Additional information section */}
              <Campo name="informacionRelevante" className="mt-4">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Señalar información relevante que permite entender el problema (citar y acompañar informes, estudios, estadísticas, experiencia de la organización, etc.):
                </label>
                <textarea
                  rows={4}
                  value={localFormData.informacionRelevante}
                  onChange={(e) => handleInputChange('informacionRelevante', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical ${
                    getError('informacionRelevante') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Incluya informes, estudios, estadísticas u otra información relevante..."
                  maxLength={1500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('informacionRelevante')}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.informacionRelevante}/1500 caracteres
                  </span>
                </div>
              </Campo>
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

export default Formulario2B1;