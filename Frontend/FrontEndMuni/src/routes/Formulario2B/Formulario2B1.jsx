import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from "react-router-dom";
import { useForm } from "../../context/numero_context";

const Formulario2B1 = () => {
  const { updateStepFormData, getFormData } = useForm();
  
  const { concursoId } = useOutletContext();
  const existingData = getFormData('form2B').paso1;

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    titulo: '',
    descripcionProblema: '',
    informacionRelevante: '',
    ...existingData.formData 
  });
  useEffect(() => {
    if (concursoId) {
      console.log("Concurso ID in Formulario2B1:", concursoId);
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

    // Validate descripción del problema
    if (!localFormData.descripcionProblema.trim()) {
      newErrors.descripcionProblema = 'La descripción del problema es obligatoria';
    } else if (localFormData.descripcionProblema.trim().length < 50) {
      newErrors.descripcionProblema = 'La descripción debe tener al menos 50 caracteres';
    } else if (localFormData.descripcionProblema.trim().length > 2000) {
      newErrors.descripcionProblema = 'La descripción no puede exceder los 2000 caracteres';
    }

    // Validate información relevante (optional but with length limits)
    if (localFormData.informacionRelevante.trim().length > 1500) {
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
    titulo: localFormData.titulo.length,
    descripcionProblema: localFormData.descripcionProblema.length,
    informacionRelevante: localFormData.informacionRelevante.length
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
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                1. TÍTULO:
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
            </div>

            {/* 2. DESCRIPCIÓN Y JUSTIFICACIÓN DEL PROBLEMA */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                2. DESCRIPCIÓN Y JUSTIFICACIÓN DEL PROBLEMA:
              </label>
              <p className="text-sm text-gray-600 mb-3 italic">
                ¿Cuál es o son los problemas que busca resolver a través de su proyecto? 
                ¿De qué forma el problema afecta al público objetivo? 
                ¿Por qué resulta importante ejecutar el proyecto para abordar el problema? 
                ¿Qué ocurre si no se implementa?
              </p>
              <textarea
                rows={6}
                value={localFormData.descripcionProblema}
                onChange={(e) => handleInputChange('descripcionProblema', e.target.value)}
                className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical mb-4 ${
                  getError('descripcionProblema') ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Describa el problema, su impacto en el público objetivo, la importancia de ejecutar el proyecto y las consecuencias de no implementarlo..."
                maxLength={2000}
                style={{ color: "#000" }}
              />
              <div className="flex justify-between mt-1">
                <span className="text-red-500 text-sm">{getError('descripcionProblema')}</span>
                <span className="text-gray-500 text-sm">
                  {characterCounts.descripcionProblema}/2000 caracteres
                </span>
              </div>
              
              {/* Additional information section */}
              <div className="mt-4">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Señalar información relevante que permite entender el problema (citar y acompañar informes, estudios, estadísticas, experiencia de la organización, etc.):
                </label>
                <textarea
                  rows={4}
                  value={localFormData.informacionRelevante}
                  onChange={(e) => handleInputChange('informacionRelevante', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError('informacionRelevante') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Incluya informes, estudios, estadísticas, experiencia de la organización u otra información relevante que respalde la comprensión del problema..."
                  maxLength={1500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('informacionRelevante')}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.informacionRelevante}/1500 caracteres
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

export default Formulario2B1;