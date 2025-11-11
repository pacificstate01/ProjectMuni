import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B1 = () => {
  const navigate = useNavigate();
  
  // State for form data
  const [formData, setFormData] = useState({
    titulo: '',
    descripcionProblema: '',
    informacionRelevante: ''
  });

  const [errors, setErrors] = useState({
    titulo: '',
    descripcionProblema: '',
    informacionRelevante: ''
  });

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateForm = () => {
    const newErrors = {
      titulo: '',
      descripcionProblema: '',
      informacionRelevante: ''
    };

    let isValid = true;

    // Validate título
    if (!formData.titulo.trim()) {
      newErrors.titulo = 'El título es obligatorio';
      isValid = false;
    } else if (formData.titulo.trim().length < 10) {
      newErrors.titulo = 'El título debe tener al menos 10 caracteres';
      isValid = false;
    } else if (formData.titulo.trim().length > 200) {
      newErrors.titulo = 'El título no puede exceder los 200 caracteres';
      isValid = false;
    }

    // Validate descripción del problema
    if (!formData.descripcionProblema.trim()) {
      newErrors.descripcionProblema = 'La descripción del problema es obligatoria';
      isValid = false;
    } else if (formData.descripcionProblema.trim().length < 50) {
      newErrors.descripcionProblema = 'La descripción debe tener al menos 50 caracteres';
      isValid = false;
    } else if (formData.descripcionProblema.trim().length > 2000) {
      newErrors.descripcionProblema = 'La descripción no puede exceder los 2000 caracteres';
      isValid = false;
    }

    // Validate información relevante (optional but with length limits)
    if (formData.informacionRelevante.trim().length > 1500) {
      newErrors.informacionRelevante = 'La información relevante no puede exceder los 1500 caracteres';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleInputChange = (field, value) => {
    const cleanedValue = validateText(value);
    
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
  };

  const handleSiguiente = () => {
    if (validateForm()) {
      // Prepare data for backend
      const submissionData = {
        programaProyecto: {
          titulo: formData.titulo.trim(),
          descripcionProblema: formData.descripcionProblema.trim(),
          informacionRelevante: formData.informacionRelevante.trim(),
          timestamp: new Date().toISOString()
        }
      };

      // Save to localStorage (temporary - replace with actual API call)
      localStorage.setItem('form2b_paso1', JSON.stringify(submissionData));
      
      console.log('Form data ready for backend:', submissionData);
      navigate('/form2b/paso2');
    }
  };

  const handleAtras = () => {
    navigate('/');
  };

  // Character counters
  const characterCounts = {
    titulo: formData.titulo.length,
    descripcionProblema: formData.descripcionProblema.length,
    informacionRelevante: formData.informacionRelevante.length
  };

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
                value={formData.titulo}
                onChange={(e) => handleInputChange('titulo', e.target.value)}
                className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black ${
                  errors.titulo ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Ingrese el título del programa o proyecto"
                maxLength={200}
              />
              <div className="flex justify-between mt-1">
                <span className="text-red-500 text-sm">{errors.titulo}</span>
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
                value={formData.descripcionProblema}
                onChange={(e) => handleInputChange('descripcionProblema', e.target.value)}
                className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical mb-4 ${
                  errors.descripcionProblema ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Describa el problema, su impacto en el público objetivo, la importancia de ejecutar el proyecto y las consecuencias de no implementarlo..."
                maxLength={2000}
              />
              <div className="flex justify-between mt-1">
                <span className="text-red-500 text-sm">{errors.descripcionProblema}</span>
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
                  value={formData.informacionRelevante}
                  onChange={(e) => handleInputChange('informacionRelevante', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.informacionRelevante ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Incluya informes, estudios, estadísticas, experiencia de la organización u otra información relevante que respalde la comprensión del problema..."
                  maxLength={1500}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.informacionRelevante}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.informacionRelevante}/1500 caracteres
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

export default Formulario2B1;