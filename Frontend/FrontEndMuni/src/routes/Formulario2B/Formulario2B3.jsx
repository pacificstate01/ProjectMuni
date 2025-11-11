import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B3 = () => {
  const navigate = useNavigate();

  // State for form data
  const [formData, setFormData] = useState({
    numeroBeneficiariosDirectos: '',
    caracteristicasBeneficiariosDirectos: '',
    numeroBeneficiariosIndirectos: '',
    caracteristicasBeneficiariosIndirectos: ''
  });

  const [errors, setErrors] = useState({
    numeroBeneficiariosDirectos: '',
    caracteristicasBeneficiariosDirectos: '',
    numeroBeneficiariosIndirectos: '',
    caracteristicasBeneficiariosIndirectos: ''
  });

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateNumber = (value) => {
    return value.replace(/[^0-9]/g, '');
  };

  const validateForm = () => {
    const newErrors = {
      numeroBeneficiariosDirectos: '',
      caracteristicasBeneficiariosDirectos: '',
      numeroBeneficiariosIndirectos: '',
      caracteristicasBeneficiariosIndirectos: ''
    };

    let isValid = true;

    // Validate número beneficiarios directos
    if (!formData.numeroBeneficiariosDirectos.trim()) {
      newErrors.numeroBeneficiariosDirectos = 'El número de beneficiarios directos es obligatorio';
      isValid = false;
    } else if (parseInt(formData.numeroBeneficiariosDirectos) < 0) {
      newErrors.numeroBeneficiariosDirectos = 'El número no puede ser negativo';
      isValid = false;
    } else if (parseInt(formData.numeroBeneficiariosDirectos) > 100000) {
      newErrors.numeroBeneficiariosDirectos = 'El número es demasiado alto';
      isValid = false;
    }

    // Validate características beneficiarios directos
    if (!formData.caracteristicasBeneficiariosDirectos.trim()) {
      newErrors.caracteristicasBeneficiariosDirectos = 'Las características de beneficiarios directos son obligatorias';
      isValid = false;
    } else if (formData.caracteristicasBeneficiariosDirectos.trim().length < 30) {
      newErrors.caracteristicasBeneficiariosDirectos = 'La descripción debe tener al menos 30 caracteres';
      isValid = false;
    } else if (formData.caracteristicasBeneficiariosDirectos.trim().length > 1500) {
      newErrors.caracteristicasBeneficiariosDirectos = 'La descripción no puede exceder los 1500 caracteres';
      isValid = false;
    }

    // Validate número beneficiarios indirectos
    if (!formData.numeroBeneficiariosIndirectos.trim()) {
      newErrors.numeroBeneficiariosIndirectos = 'El número de beneficiarios indirectos es obligatorio';
      isValid = false;
    } else if (parseInt(formData.numeroBeneficiariosIndirectos) < 0) {
      newErrors.numeroBeneficiariosIndirectos = 'El número no puede ser negativo';
      isValid = false;
    } else if (parseInt(formData.numeroBeneficiariosIndirectos) > 1000000) {
      newErrors.numeroBeneficiariosIndirectos = 'El número es demasiado alto';
      isValid = false;
    }

    // Validate características beneficiarios indirectos
    if (!formData.caracteristicasBeneficiariosIndirectos.trim()) {
      newErrors.caracteristicasBeneficiariosIndirectos = 'Las características de beneficiarios indirectos son obligatorias';
      isValid = false;
    } else if (formData.caracteristicasBeneficiariosIndirectos.trim().length < 30) {
      newErrors.caracteristicasBeneficiariosIndirectos = 'La descripción debe tener al menos 30 caracteres';
      isValid = false;
    } else if (formData.caracteristicasBeneficiariosIndirectos.trim().length > 1500) {
      newErrors.caracteristicasBeneficiariosIndirectos = 'La descripción no puede exceder los 1500 caracteres';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Expose validation function to parent layout
  useEffect(() => {
    window.validateStep3 = validateForm;
    
    return () => {
      delete window.validateStep3;
    };
  }, [formData]);

  const handleInputChange = (field, value, isNumber = false) => {
    const cleanedValue = isNumber ? validateNumber(value) : validateText(value);
    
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
        publicoObjetivo: {
          beneficiariosDirectos: {
            numero: parseInt(formData.numeroBeneficiariosDirectos) || 0,
            caracteristicas: formData.caracteristicasBeneficiariosDirectos.trim(),
            descripcion: "Socios y personas de la comunidad directamente involucradas"
          },
          beneficiariosIndirectos: {
            numero: parseInt(formData.numeroBeneficiariosIndirectos) || 0,
            caracteristicas: formData.caracteristicasBeneficiariosIndirectos.trim(),
            descripcion: "Comunidad del entorno indirectamente influenciada"
          },
          timestamp: new Date().toISOString()
        }
      };

      // Save to localStorage (temporary - replace with actual API call)
      const existingData = JSON.parse(localStorage.getItem('form2b_paso2') || '{}');
      const allData = { ...existingData, ...submissionData };
      localStorage.setItem('form2b_paso3', JSON.stringify(allData));
      
      console.log('Form data ready for backend:', submissionData);
      navigate('/form2b/paso4');
    }
  };

  const handleAtras = () => {
    navigate('/form2b/paso2');
  };

  // Character counters
  const characterCounts = {
    caracteristicasBeneficiariosDirectos: formData.caracteristicasBeneficiariosDirectos.length,
    caracteristicasBeneficiariosIndirectos: formData.caracteristicasBeneficiariosIndirectos.length
  };

  return (
    <div data-step-validation="validateStep3" className="p-8">
      <div className="space-y-8">
        {/* 3. PÚBLICO OBJETIVO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {/* Section Header */}
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">3. PÚBLICO OBJETIVO</h3>
          </div>
          
          <div className="p-6 space-y-8">
            {/* Introductory text */}
            <div className="text-center">
              <p className="text-gray-700 font-medium">
                Identificar los beneficiarios del proyecto.
              </p>
            </div>

            {/* a) Beneficiarios Directos */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-md font-bold text-gray-700 mb-4">a) BENEFICIARIOS DIRECTOS</h4>
              <p className="text-sm text-gray-600 mb-4 italic">
                Son aquellos que participarán directamente en el proyecto, y, por consiguiente, se beneficiarán de su implementación (socios y personas de la comunidad directamente involucrada).
              </p>

              {/* Número total */}
              <div className="mb-6">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Número total de Beneficiarios directos del proyecto:
                </label>
                <input
                  type="text"
                  value={formData.numeroBeneficiariosDirectos}
                  onChange={(e) => handleInputChange('numeroBeneficiariosDirectos', e.target.value, true)}
                  className={`w-32 border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black ${
                    errors.numeroBeneficiariosDirectos ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="0"
                  maxLength={6}
                />
                {errors.numeroBeneficiariosDirectos && (
                  <span className="text-red-500 text-sm ml-2">{errors.numeroBeneficiariosDirectos}</span>
                )}
              </div>

              {/* Características principales */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Características principales:
                </label>
                <p className="text-sm text-gray-600 mb-3 italic">
                  Se debe identificar las características de tipo sociodemográficas y socioeconómicas de la población beneficiaria, incluyendo tramo etario y criterios de selección que se utilizará para seleccionar a los participantes del proyecto. (describa, por ejemplo, si pertenecen a los siguientes grupos como: pueblos originarios, niñez, juventud, personas mayores, personas con discapacidad, personas en situación de calle, personas de la diversidad sexual, entre otros).
                </p>
                <textarea
                  rows={6}
                  value={formData.caracteristicasBeneficiariosDirectos}
                  onChange={(e) => handleInputChange('caracteristicasBeneficiariosDirectos', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.caracteristicasBeneficiariosDirectos ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa las características sociodemográficas, tramo etario, criterios de selección y grupos específicos de los beneficiarios directos..."
                  maxLength={1500}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.caracteristicasBeneficiariosDirectos}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.caracteristicasBeneficiariosDirectos}/1500 caracteres
                  </span>
                </div>
              </div>
            </div>

            {/* b) Beneficiarios Indirectos */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-md font-bold text-gray-700 mb-4">b) BENEFICIARIOS INDIRECTOS</h4>
              <p className="text-sm text-gray-600 mb-4 italic">
                Son aquellos que, con frecuencia, aunque no participen directamente del proyecto, de igual modo serán alcanzadas e influenciadas por el mismo. (Ej. La comunidad del entorno).
              </p>

              {/* Número aproximado */}
              <div className="mb-6">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Número aproximado de Beneficiarios indirectos del proyecto:
                </label>
                <input
                  type="text"
                  value={formData.numeroBeneficiariosIndirectos}
                  onChange={(e) => handleInputChange('numeroBeneficiariosIndirectos', e.target.value, true)}
                  className={`w-32 border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black ${
                    errors.numeroBeneficiariosIndirectos ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="0"
                  maxLength={7}
                />
                {errors.numeroBeneficiariosIndirectos && (
                  <span className="text-red-500 text-sm ml-2">{errors.numeroBeneficiariosIndirectos}</span>
                )}
              </div>

              {/* Características principales */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Características principales:
                </label>
                <p className="text-sm text-gray-600 mb-3 italic">
                  Describa las principales características de la comunidad y su entorno (económico, social, ambiental, cultural, legal, etc.), y cómo impactará el proyecto.
                </p>
                <textarea
                  rows={6}
                  value={formData.caracteristicasBeneficiariosIndirectos}
                  onChange={(e) => handleInputChange('caracteristicasBeneficiariosIndirectos', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.caracteristicasBeneficiariosIndirectos ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa las características de la comunidad, el entorno y el impacto esperado del proyecto en los beneficiarios indirectos..."
                  maxLength={1500}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.caracteristicasBeneficiariosIndirectos}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.caracteristicasBeneficiariosIndirectos}/1500 caracteres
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

export default Formulario2B3;