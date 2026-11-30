import React, { useState, useEffect } from 'react';
import { Campo } from "../../components/forms";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom";
import { Obligatorio } from "../../components/forms/Obligatorio";
const Formulario2B3 = () => {
  const { updateStepFormData, getFormData } = useForm();
  
 
  const existingData = getFormData('form2B').paso3;
  const { concursoId } = useOutletContext();
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    numeroBeneficiariosDirectos: '',
    caracteristicasBeneficiariosDirectos: '',
    numeroBeneficiariosIndirectos: '',
    caracteristicasBeneficiariosIndirectos: '',
    ...existingData.formData 
  });

  useEffect(() => {
    if (concursoId) {
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));
      
      updateStepFormData('form2B', 'paso3', 'concurso_id', concursoId);
    }
  }, [concursoId]);
  const [errors, setErrors] = useState({});

  
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso3') {
        const isValid = validateForm();
        
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso3',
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

  const validateNumber = (value) => {
    return value.replace(/[^0-9]/g, '');
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    // Validate número beneficiarios directos
    if (!localFormData.numeroBeneficiariosDirectos.trim()) {
      newErrors.numeroBeneficiariosDirectos = 'El número de beneficiarios directos es obligatorio';
    } else if (parseInt(localFormData.numeroBeneficiariosDirectos) < 0) {
      newErrors.numeroBeneficiariosDirectos = 'El número no puede ser negativo';
    } else if (parseInt(localFormData.numeroBeneficiariosDirectos) > 100000) {
      newErrors.numeroBeneficiariosDirectos = 'El número es demasiado alto';
    }

    // Validate características beneficiarios directos
    if (!localFormData.caracteristicasBeneficiariosDirectos.trim()) {
      newErrors.caracteristicasBeneficiariosDirectos = 'Las características de beneficiarios directos son obligatorias';
    } else if (localFormData.caracteristicasBeneficiariosDirectos.trim().length < 30) {
      newErrors.caracteristicasBeneficiariosDirectos = 'La descripción debe tener al menos 30 caracteres';
    } else if (localFormData.caracteristicasBeneficiariosDirectos.trim().length > 1500) {
      newErrors.caracteristicasBeneficiariosDirectos = 'La descripción no puede exceder los 1500 caracteres';
    }

    // Validate número beneficiarios indirectos
    if (!localFormData.numeroBeneficiariosIndirectos.trim()) {
      newErrors.numeroBeneficiariosIndirectos = 'El número de beneficiarios indirectos es obligatorio';
    } else if (parseInt(localFormData.numeroBeneficiariosIndirectos) < 0) {
      newErrors.numeroBeneficiariosIndirectos = 'El número no puede ser negativo';
    } else if (parseInt(localFormData.numeroBeneficiariosIndirectos) > 1000000) {
      newErrors.numeroBeneficiariosIndirectos = 'El número es demasiado alto';
    }

    // Validate características beneficiarios indirectos
    if (!localFormData.caracteristicasBeneficiariosIndirectos.trim()) {
      newErrors.caracteristicasBeneficiariosIndirectos = 'Las características de beneficiarios indirectos son obligatorias';
    } else if (localFormData.caracteristicasBeneficiariosIndirectos.trim().length < 30) {
      newErrors.caracteristicasBeneficiariosIndirectos = 'La descripción debe tener al menos 30 caracteres';
    } else if (localFormData.caracteristicasBeneficiariosIndirectos.trim().length > 1500) {
      newErrors.caracteristicasBeneficiariosIndirectos = 'La descripción no puede exceder los 1500 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value, isNumber = false) => {
    const cleanedValue = isNumber ? validateNumber(value) : validateText(value);
    
    const newFormData = {
      ...localFormData,
      [field]: cleanedValue
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso3', field, cleanedValue);

  
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  
  const characterCounts = {
    caracteristicasBeneficiariosDirectos: localFormData.caracteristicasBeneficiariosDirectos.length,
    caracteristicasBeneficiariosIndirectos: localFormData.caracteristicasBeneficiariosIndirectos.length
  };

  const getError = (field) => errors[field];

  return (
    <div className="p-8">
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
              <Campo name="numeroBeneficiariosDirectos" className="mb-6">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Número total de Beneficiarios directos del proyecto:<Obligatorio />
                </label>
                <input
                  type="text"
                  value={localFormData.numeroBeneficiariosDirectos}
                  onChange={(e) => handleInputChange('numeroBeneficiariosDirectos', e.target.value, true)}
                  className={`w-32 border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    getError('numeroBeneficiariosDirectos') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="0"
                  maxLength={6}
                  style={{ color: "#000" }}
                />
                {getError('numeroBeneficiariosDirectos') && (
                  <span className="text-red-500 text-sm ml-2">{getError('numeroBeneficiariosDirectos')}</span>
                )}
              </Campo>

              {/* Características principales */}
              <Campo name="caracteristicasBeneficiariosDirectos">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Características principales:<Obligatorio />
                </label>
                <p className="text-sm text-gray-600 mb-3 italic">
                  Se debe identificar las características de tipo sociodemográficas y socioeconómicas de la población beneficiaria, incluyendo tramo etario y criterios de selección que se utilizará para seleccionar a los participantes del proyecto. (describa, por ejemplo, si pertenecen a los siguientes grupos como: pueblos originarios, niñez, juventud, personas mayores, personas con discapacidad, personas en situación de calle, personas de la diversidad sexual, entre otros).
                </p>
                <textarea
                  rows={6}
                  value={localFormData.caracteristicasBeneficiariosDirectos}
                  onChange={(e) => handleInputChange('caracteristicasBeneficiariosDirectos', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError('caracteristicasBeneficiariosDirectos') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa las características sociodemográficas, tramo etario, criterios de selección y grupos específicos de los beneficiarios directos..."
                  maxLength={1500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('caracteristicasBeneficiariosDirectos')}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.caracteristicasBeneficiariosDirectos}/1500 caracteres
                  </span>
                </div>
              </Campo>
            </div>

            {/* b) Beneficiarios Indirectos */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-md font-bold text-gray-700 mb-4">b) BENEFICIARIOS INDIRECTOS</h4>
              <p className="text-sm text-gray-600 mb-4 italic">
                Son aquellos que, con frecuencia, aunque no participen directamente del proyecto, de igual modo serán alcanzadas e influenciadas por el mismo. (Ej. La comunidad del entorno).
              </p>

              {/* Número aproximado */}
              <Campo name="numeroBeneficiariosIndirectos" className="mb-6">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Número aproximado de Beneficiarios indirectos del proyecto:<Obligatorio />
                </label>
                <input
                  type="text"
                  value={localFormData.numeroBeneficiariosIndirectos}
                  onChange={(e) => handleInputChange('numeroBeneficiariosIndirectos', e.target.value, true)}
                  className={`w-32 border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    getError('numeroBeneficiariosIndirectos') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="0"
                  maxLength={7}
                  style={{ color: "#000" }}
                />
                {getError('numeroBeneficiariosIndirectos') && (
                  <span className="text-red-500 text-sm ml-2">{getError('numeroBeneficiariosIndirectos')}</span>
                )}
              </Campo>

              {/* Características principales */}
              <Campo name="caracteristicasBeneficiariosIndirectos">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Características principales:<Obligatorio />
                </label>
                <p className="text-sm text-gray-600 mb-3 italic">
                  Describa las principales características de la comunidad y su entorno (económico, social, ambiental, cultural, legal, etc.), y cómo impactará el proyecto.
                </p>
                <textarea
                  rows={6}
                  value={localFormData.caracteristicasBeneficiariosIndirectos}
                  onChange={(e) => handleInputChange('caracteristicasBeneficiariosIndirectos', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError('caracteristicasBeneficiariosIndirectos') ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa las características de la comunidad, el entorno y el impacto esperado del proyecto en los beneficiarios indirectos..."
                  maxLength={1500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{getError('caracteristicasBeneficiariosIndirectos')}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.caracteristicasBeneficiariosIndirectos}/1500 caracteres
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

export default Formulario2B3;