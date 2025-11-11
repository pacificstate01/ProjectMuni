import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B5 = () => {
  const navigate = useNavigate();
  
  // State for form data
  const [formData, setFormData] = useState({
    actividades: Array(10).fill({
      actividad: '',
      fechaInicio: '',
      fechaTermino: '',
      responsable: '',
      antecedente: ''
    }),
    planDifusion: {
      registroFotografico: '',
      mediosDifusion: '',
      hitoComunicacional: ''
    }
  });

  const [errors, setErrors] = useState({
    actividades: Array(10).fill({
      actividad: '',
      fechaInicio: '',
      fechaTermino: '',
      responsable: '',
      antecedente: ''
    }),
    planDifusion: {
      registroFotografico: '',
      mediosDifusion: '',
      hitoComunicacional: ''
    }
  });

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateForm = () => {
    const newErrors = {
      actividades: Array(10).fill({
        actividad: '',
        fechaInicio: '',
        fechaTermino: '',
        responsable: '',
        antecedente: ''
      }),
      planDifusion: {
        registroFotografico: '',
        mediosDifusion: '',
        hitoComunicacional: ''
      }
    };

    let isValid = true;
    let hasAtLeastOneActivity = false;

    // Validate actividades
    formData.actividades.forEach((actividad, index) => {
      // Check if this activity has any data
      const hasData = actividad.actividad.trim() || actividad.fechaInicio || 
                     actividad.fechaTermino || actividad.responsable.trim();

      if (hasData) {
        hasAtLeastOneActivity = true;

        // Validate actividad description
        if (!actividad.actividad.trim()) {
          newErrors.actividades[index].actividad = 'La descripción de la actividad es obligatoria';
          isValid = false;
        } else if (actividad.actividad.trim().length < 10) {
          newErrors.actividades[index].actividad = 'La descripción debe tener al menos 10 caracteres';
          isValid = false;
        } else if (actividad.actividad.trim().length > 200) {
          newErrors.actividades[index].actividad = 'La descripción no puede exceder los 200 caracteres';
          isValid = false;
        }

        // Validate fecha inicio
        if (!actividad.fechaInicio) {
          newErrors.actividades[index].fechaInicio = 'La fecha de inicio es obligatoria';
          isValid = false;
        }

        // Validate fecha término
        if (!actividad.fechaTermino) {
          newErrors.actividades[index].fechaTermino = 'La fecha de término es obligatoria';
          isValid = false;
        } else if (actividad.fechaInicio && actividad.fechaTermino) {
          const inicio = new Date(actividad.fechaInicio);
          const termino = new Date(actividad.fechaTermino);
          if (termino < inicio) {
            newErrors.actividades[index].fechaTermino = 'La fecha de término no puede ser anterior a la fecha de inicio';
            isValid = false;
          }
        }

        // Validate responsable
        if (!actividad.responsable.trim()) {
          newErrors.actividades[index].responsable = 'El responsable es obligatorio';
          isValid = false;
        } else if (actividad.responsable.trim().length < 3) {
          newErrors.actividades[index].responsable = 'El nombre del responsable debe tener al menos 3 caracteres';
          isValid = false;
        } else if (actividad.responsable.trim().length > 100) {
          newErrors.actividades[index].responsable = 'El nombre no puede exceder los 100 caracteres';
          isValid = false;
        }

        // Validate antecedente (optional but with length limits)
        if (actividad.antecedente.trim().length > 200) {
          newErrors.actividades[index].antecedente = 'Los antecedentes no pueden exceder los 200 caracteres';
          isValid = false;
        }
      }
    });

    if (!hasAtLeastOneActivity) {
      newErrors.actividades[0].actividad = 'Debe completar al menos una actividad';
      isValid = false;
    }

    // Validate plan de difusión
    if (!formData.planDifusion.registroFotografico.trim()) {
      newErrors.planDifusion.registroFotografico = 'El plan de registro fotográfico es obligatorio';
      isValid = false;
    } else if (formData.planDifusion.registroFotografico.trim().length < 20) {
      newErrors.planDifusion.registroFotografico = 'La descripción debe tener al menos 20 caracteres';
      isValid = false;
    } else if (formData.planDifusion.registroFotografico.trim().length > 500) {
      newErrors.planDifusion.registroFotografico = 'La descripción no puede exceder los 500 caracteres';
      isValid = false;
    }

    if (!formData.planDifusion.mediosDifusion.trim()) {
      newErrors.planDifusion.mediosDifusion = 'Los medios de difusión son obligatorios';
      isValid = false;
    } else if (formData.planDifusion.mediosDifusion.trim().length < 20) {
      newErrors.planDifusion.mediosDifusion = 'La descripción debe tener al menos 20 caracteres';
      isValid = false;
    } else if (formData.planDifusion.mediosDifusion.trim().length > 500) {
      newErrors.planDifusion.mediosDifusion = 'La descripción no puede exceder los 500 caracteres';
      isValid = false;
    }

    if (!formData.planDifusion.hitoComunicacional.trim()) {
      newErrors.planDifusion.hitoComunicacional = 'El hito comunicacional es obligatorio';
      isValid = false;
    } else if (formData.planDifusion.hitoComunicacional.trim().length < 20) {
      newErrors.planDifusion.hitoComunicacional = 'La descripción debe tener al menos 20 caracteres';
      isValid = false;
    } else if (formData.planDifusion.hitoComunicacional.trim().length > 500) {
      newErrors.planDifusion.hitoComunicacional = 'La descripción no puede exceder los 500 caracteres';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Expose validation function to parent layout
  useEffect(() => {
    window.validateStep5 = validateForm;
    
    return () => {
      delete window.validateStep5;
    };
  }, [formData]);

  const handleActividadChange = (index, field, value) => {
    const nuevasActividades = [...formData.actividades];
    
    if (field === 'actividad' || field === 'responsable' || field === 'antecedente') {
      nuevasActividades[index] = {
        ...nuevasActividades[index],
        [field]: validateText(value)
      };
    } else {
      nuevasActividades[index] = {
        ...nuevasActividades[index],
        [field]: value
      };
    }
    
    setFormData(prev => ({
      ...prev,
      actividades: nuevasActividades
    }));

    // Clear errors for this field
    if (errors.actividades[index][field]) {
      const newErrors = [...errors.actividades];
      newErrors[index] = {
        ...newErrors[index],
        [field]: ''
      };
      setErrors(prev => ({
        ...prev,
        actividades: newErrors
      }));
    }
  };

  const handlePlanDifusionChange = (field, value) => {
    const cleanedValue = validateText(value);
    
    setFormData(prev => ({
      ...prev,
      planDifusion: {
        ...prev.planDifusion,
        [field]: cleanedValue
      }
    }));

    // Clear errors
    if (errors.planDifusion[field]) {
      setErrors(prev => ({
        ...prev,
        planDifusion: {
          ...prev.planDifusion,
          [field]: ''
        }
      }));
    }
  };

  const handleSiguiente = () => {
    if (validateForm()) {
      // Prepare data for backend - filter out empty activities
      const actividadesFiltradas = formData.actividades
        .map((actividad, index) => ({
          ...actividad,
          numero: index + 1
        }))
        .filter(actividad => 
          actividad.actividad.trim() || 
          actividad.fechaInicio || 
          actividad.fechaTermino || 
          actividad.responsable.trim()
        );

      const submissionData = {
        planAccion: {
          actividades: actividadesFiltradas,
          planDifusion: {
            registroFotografico: formData.planDifusion.registroFotografico.trim(),
            mediosDifusion: formData.planDifusion.mediosDifusion.trim(),
            hitoComunicacional: formData.planDifusion.hitoComunicacional.trim()
          },
          timestamp: new Date().toISOString()
        }
      };

      // Save to localStorage (temporary - replace with actual API call)
      const existingData = JSON.parse(localStorage.getItem('form2b_paso4') || '{}');
      const allData = { ...existingData, ...submissionData };
      localStorage.setItem('form2b_paso5', JSON.stringify(allData));
      
      console.log('Form data ready for backend:', submissionData);
      navigate('/form2b/paso6');
    }
  };

  const handleAtras = () => {
    navigate('/form2b/paso4');
  };

  // Character counters for plan de difusión
  const characterCounts = {
    registroFotografico: formData.planDifusion.registroFotografico.length,
    mediosDifusion: formData.planDifusion.mediosDifusion.length,
    hitoComunicacional: formData.planDifusion.hitoComunicacional.length
  };

  return (
    <div data-step-validation="validateStep5" className="p-8">
      <div className="space-y-8">
        {/* 6. PLAN DE ACCIÓN Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">6. PLAN DE ACCIÓN</h3>
          </div>
          <div className="p-6">
            <p className="text-gray-700 mb-6">
              Describa las actividades, según orden cronológico en que se desarrollarán, las fechas estimadas de realización, la persona responsable de implementarlas y cualquier otro dato relevante.
            </p>

            {/* Table for actividades */}
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700 w-16">
                      Actividad
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Descripción de la Actividad
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Fecha estimada de inicio
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Fecha estimada de término
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Responsable
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Otro antecedente
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {formData.actividades.map((actividad, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-4 py-2 font-medium text-gray-700">
                        {index + 1}.
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.actividad}
                          onChange={(e) => handleActividadChange(index, 'actividad', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black ${
                            errors.actividades[index]?.actividad ? 'bg-red-50' : ''
                          }`}
                          placeholder="Descripción de la actividad"
                          maxLength={200}
                        />
                        {errors.actividades[index]?.actividad && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.actividades[index].actividad}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="date"
                          value={actividad.fechaInicio}
                          onChange={(e) => handleActividadChange(index, 'fechaInicio', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black ${
                            errors.actividades[index]?.fechaInicio ? 'bg-red-50' : ''
                          }`}
                        />
                        {errors.actividades[index]?.fechaInicio && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.actividades[index].fechaInicio}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="date"
                          value={actividad.fechaTermino}
                          onChange={(e) => handleActividadChange(index, 'fechaTermino', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black ${
                            errors.actividades[index]?.fechaTermino ? 'bg-red-50' : ''
                          }`}
                        />
                        {errors.actividades[index]?.fechaTermino && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.actividades[index].fechaTermino}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.responsable}
                          onChange={(e) => handleActividadChange(index, 'responsable', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black ${
                            errors.actividades[index]?.responsable ? 'bg-red-50' : ''
                          }`}
                          placeholder="Nombre del responsable"
                          maxLength={100}
                        />
                        {errors.actividades[index]?.responsable && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.actividades[index].responsable}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.antecedente}
                          onChange={(e) => handleActividadChange(index, 'antecedente', e.target.value)}
                          className={`w-full border-0 focus:ring-0 focus:outline-none text-black ${
                            errors.actividades[index]?.antecedente ? 'bg-red-50' : ''
                          }`}
                          placeholder="Otros antecedentes"
                          maxLength={200}
                        />
                        {errors.actividades[index]?.antecedente && (
                          <div className="text-red-500 text-xs mt-1">
                            {errors.actividades[index].antecedente}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 7. PLAN DE DIFUSIÓN Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">7. PLAN DE DIFUSIÓN</h3>
          </div>
          <div className="p-6">
            <p className="text-gray-700 mb-4">
              Describa un plan de difusión que contemple registro fotográfico de las actividades involucradas al proyecto, los medios de difusión de los mismos y que incluya al menos un hito comunicaciones en el que se convoque y mencione a la Municipalidad de Árica como origen del financiamiento (afiches, lienzos, invitaciones, etc.)
            </p>
            
            <div className="space-y-6">
              {/* Registro fotográfico */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Registro Fotográfico:
                </label>
                <textarea
                  rows={3}
                  value={formData.planDifusion.registroFotografico}
                  onChange={(e) => handlePlanDifusionChange('registroFotografico', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.planDifusion.registroFotografico ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa el plan de registro fotográfico de las actividades..."
                  maxLength={500}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.planDifusion.registroFotografico}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.registroFotografico}/500 caracteres
                  </span>
                </div>
              </div>

              {/* Medios de difusión */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Medios de Difusión:
                </label>
                <textarea
                  rows={3}
                  value={formData.planDifusion.mediosDifusion}
                  onChange={(e) => handlePlanDifusionChange('mediosDifusion', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.planDifusion.mediosDifusion ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa los medios de difusión que utilizará (redes sociales, prensa, radio, etc.)..."
                  maxLength={500}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.planDifusion.mediosDifusion}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.mediosDifusion}/500 caracteres
                  </span>
                </div>
              </div>

              {/* Hito comunicacional */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Hito Comunicacional - Mención a Municipalidad de Árica:
                </label>
                <textarea
                  rows={3}
                  value={formData.planDifusion.hitoComunicacional}
                  onChange={(e) => handlePlanDifusionChange('hitoComunicacional', e.target.value)}
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical ${
                    errors.planDifusion.hitoComunicacional ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describa al menos un hito donde se mencione a la Municipalidad de Árica como origen del financiamiento..."
                  maxLength={500}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">{errors.planDifusion.hitoComunicacional}</span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.hitoComunicacional}/500 caracteres
                  </span>
                </div>
              </div>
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

export default Formulario2B5;