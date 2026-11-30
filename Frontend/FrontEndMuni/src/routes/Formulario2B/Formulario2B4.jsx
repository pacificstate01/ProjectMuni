import React, { useState, useEffect } from 'react';
import { Campo } from "../../components/forms";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom";
import { Obligatorio } from "../../components/forms/Obligatorio";
const Formulario2B4 = () => {
  const { updateStepFormData, getFormData } = useForm();
  
  
  const existingData = getFormData('form2B').paso4;
  const { concursoId } = useOutletContext();
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    organizacionSinSede: '',
    criteriosSeleccionados: [],
    definicionDiagnostico: '',
    accionesInclusion: { accion1: '', accion2: '' },
    accionGenero: '',
    accionesAmbiental: { medida: '', accion: '' },
    ...existingData.formData 
  });

  useEffect(() => {
      if (concursoId) {
        setLocalFormData(prev => ({
          ...prev,
          concurso_id: concursoId
        }));
        
        updateStepFormData('form2B', 'paso4', 'concurso_id', concursoId);
      }
    }, [concursoId]);
    const [errors, setErrors] = useState({});

  
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso4') {
        const isValid = validateForm();
        
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso4',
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
 
    if (localFormData.organizacionSinSede && localFormData.organizacionSinSede.trim().length > 1000) {
      newErrors.organizacionSinSede = 'La descripción no puede exceder los 1000 caracteres';
    }

    const selected = localFormData.criteriosSeleccionados || [];
    
    // At least 1 criterion required
    if (selected.length === 0) {
      newErrors.criteriosSeleccionados = 'Debe seleccionar al menos un criterio de selección';
    }

    // If 2+ criteria selected, EACH must have justification
    const needsJustification = selected.length >= 2;

    if (needsJustification || selected.length === 1) {
      // Validate each selected criterion's fields
      if (selected.includes('originalidad')) {
        if (!localFormData.definicionDiagnostico?.trim()) {
          newErrors.definicionDiagnostico = 'La justificación es obligatoria';
        } else if (localFormData.definicionDiagnostico.trim().length < 30) {
          newErrors.definicionDiagnostico = 'La definición debe tener al menos 30 caracteres';
        }
      }

      if (selected.includes('inclusion')) {
        if (!localFormData.accionesInclusion?.accion1?.trim()) {
          newErrors.accionInclusion1 = 'La justificación es obligatoria';
        } else if (localFormData.accionesInclusion.accion1.trim().length < 20) {
          newErrors.accionInclusion1 = 'La acción debe tener al menos 20 caracteres';
        }
      }

      if (selected.includes('genero')) {
        if (!localFormData.accionGenero?.trim()) {
          newErrors.accionGenero = 'La justificación es obligatoria';
        } else if (localFormData.accionGenero.trim().length < 20) {
          newErrors.accionGenero = 'La acción debe tener al menos 20 caracteres';
        }
      }

      if (selected.includes('ambiental')) {
        if (!localFormData.accionesAmbiental?.medida?.trim()) {
          newErrors.medidaAmbiental = 'La justificación es obligatoria';
        } else if (localFormData.accionesAmbiental.medida.trim().length < 20) {
          newErrors.medidaAmbiental = 'La medida debe tener al menos 20 caracteres';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value, subField = null) => {
    const cleanedValue = validateText(value);
    
    if (subField) {
      const newNestedData = {
        ...localFormData[field],
        [subField]: cleanedValue
      };
      
      const newFormData = {
        ...localFormData,
        [field]: newNestedData
      };
      
      setLocalFormData(newFormData);
      updateStepFormData('form2B', 'paso4', field, newNestedData);

      // Clear nested errors
      const errorKey = subField === 'accion1' ? 'accionInclusion1' :
                     subField === 'accion2' ? 'accionInclusion2' :
                     subField === 'medida' ? 'medidaAmbiental' :
                     subField === 'accion' ? 'accionAmbiental' : subField;
      
      if (errors[errorKey]) {
        setErrors(prev => ({
          ...prev,
          [errorKey]: ''
        }));
      }
    } else {
    
      const newFormData = {
        ...localFormData,
        [field]: cleanedValue
      };
      
      setLocalFormData(newFormData);
      updateStepFormData('form2B', 'paso4', field, cleanedValue);

 
      if (errors[field]) {
        setErrors(prev => ({
          ...prev,
          [field]: ''
        }));
      }
    }
  };

  const handleCriterioChange = (criterio) => {
    const current = localFormData.criteriosSeleccionados || [];
    let updated;
    
    if (current.includes(criterio)) {
      // Remove if already selected
      updated = current.filter(c => c !== criterio);
    } else {
      // Add to selection
      updated = [...current, criterio];
    }
    
    const newFormData = {
      ...localFormData,
      criteriosSeleccionados: updated
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso4', 'criteriosSeleccionados', updated);

    if (errors.criteriosSeleccionados) {
      setErrors(prev => ({
        ...prev,
        criteriosSeleccionados: ''
      }));
    }
  };


  const characterCounts = {
    organizacionSinSede: localFormData.organizacionSinSede.length,
    definicionDiagnostico: localFormData.definicionDiagnostico.length,
    accionGenero: localFormData.accionGenero.length,
    inclusionAccion1: localFormData.accionesInclusion.accion1.length,
    inclusionAccion2: localFormData.accionesInclusion.accion2.length,
    ambientalMedida: localFormData.accionesAmbiental.medida.length,
    ambientalAccion: localFormData.accionesAmbiental.accion.length
  };

  const getError = (field) => errors[field];

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 4. Organización sin sede en Arica */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">4. ORGANIZACIÓN SIN SEDE EN ARICA</h3>
          </div>
          <Campo name="organizacionSinSede" className="p-6">
            <p className="text-gray-700 mb-4">
              <strong>Si la organización no cuenta con sede en la comuna de Arica:</strong> indicar cómo los resultados del proyecto beneficiarán a los habitantes de la comuna de Arica.
            </p>
            <textarea
              rows={4}
              value={localFormData.organizacionSinSede}
              onChange={(e) => handleInputChange('organizacionSinSede', e.target.value)}
              className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                getError('organizacionSinSede') ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Describa cómo el proyecto beneficiará a los habitantes de Arica si la organización no tiene sede en la comuna..."
              maxLength={1000}
              style={{ color: "#000" }}
            />
            <div className="flex justify-between mt-1">
              <span className="text-red-500 text-sm">{getError('organizacionSinSede')}</span>
              <span className="text-gray-500 text-sm">
                {characterCounts.organizacionSinSede}/2000 caracteres
              </span>
            </div>
          </Campo>
        </div>

        {/* 5. Criterios de selección */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">5. CRITERIOS DE SELECCIÓN<Obligatorio /></h3>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-700 font-medium">
              SELECCIONE ENTRE LOS SIGUIENTES CRITERIOS, AQUEL QUE SEA MÁS PERTINENTE EN RELACIÓN AL OBJETIVO Y DESARROLLO DEL PROYECTO:
            </p>

            {getError('criteriosSeleccionados') && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <span className="text-red-600 text-sm font-medium">{getError('criteriosSeleccionados')}</span>
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                <strong>Nota:</strong> Puede seleccionar más de un criterio. Deberá justificar cada uno de los criterios seleccionados.
              </p>
            </div>

            {/* Originalidad e innovación */}
            <div className={`border rounded-lg p-4 ${(localFormData.criteriosSeleccionados || []).includes('originalidad') ? 'border-blue-400 bg-blue-50/30' : 'border-gray-200'}`}>
              <label className="flex items-start space-x-3 cursor-pointer">
                <Campo name="criteriosSeleccionados" className="shrink-0">
                  <input
                    type="checkbox"
                    checked={(localFormData.criteriosSeleccionados || []).includes('originalidad')}
                    onChange={() => handleCriterioChange('originalidad')}
                    className="mt-1 w-4 h-4 text-blue-600 focus:ring-blue-500 rounded"
                  />
                </Campo>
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
                  
                  {(localFormData.criteriosSeleccionados || []).includes('originalidad') && (
                    <Campo name="definicionDiagnostico" className="mt-4">
                      <label className="block text-sm font-bold text-gray-700 mb-2">
                        Definición del diagnóstico:<Obligatorio />
                      </label>
                      <textarea
                        rows={4}
                        value={localFormData.definicionDiagnostico}
                        onChange={(e) => handleInputChange('definicionDiagnostico', e.target.value)}
                        className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                          getError('definicionDiagnostico') ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="Describa cómo aborda la problemática desde el diagnóstico hasta las actividades propuestas, destacando la creatividad, innovación y mejores prácticas aplicadas..."
                        maxLength={1000}
                        style={{ color: "#000" }}
                      />
                      <div className="flex justify-between mt-1">
                        <span className="text-red-500 text-sm">{getError('definicionDiagnostico')}</span>
                        <span className="text-gray-500 text-sm">
                          {characterCounts.definicionDiagnostico}/2000 caracteres
                        </span>
                      </div>
                    </Campo>
                  )}
                </div>
              </label>
            </div>

            {/* Inclusión */}
            <div className={`border rounded-lg p-4 ${(localFormData.criteriosSeleccionados || []).includes('inclusion') ? 'border-blue-400 bg-blue-50/30' : 'border-gray-200'}`}>
              <label className="flex items-start space-x-3 cursor-pointer">
                <Campo name="criteriosSeleccionados" className="shrink-0">
                  <input
                    type="checkbox"
                    checked={(localFormData.criteriosSeleccionados || []).includes('inclusion')}
                    onChange={() => handleCriterioChange('inclusion')}
                    className="mt-1 w-4 h-4 text-blue-600 focus:ring-blue-500 rounded"
                  />
                </Campo>
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Inclusión</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos dos acciones que fomenten la promoción de la inclusión social y equidad social, orientadas a la disminución de barreras, brechas o inequidades sociales respecto de las comunidades y/o personas que presenten diferentes condiciones de vulnerabilidad tanto económica como social; por ejemplo: personas en situación de discapacidad, pueblos indígenas, comunidades afrodescendientes, personas de la diversidad sexual, entre otros.
                  </p>
                  
                  {(localFormData.criteriosSeleccionados || []).includes('inclusion') && (
                    <Campo name="accionesInclusion" className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de inclusión 1:<Obligatorio />
                        </label>
                        <textarea
                          rows={3}
                          value={localFormData.accionesInclusion.accion1}
                          onChange={(e) => handleInputChange('accionesInclusion', e.target.value, 'accion1')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                            getError('accionInclusion1') ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la primera acción de inclusión..."
                          maxLength={500}
                          style={{ color: "#000" }}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{getError('accionInclusion1')}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.inclusionAccion1}/2000 caracteres
                          </span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de inclusión 2:
                        </label>
                        <textarea
                          rows={3}
                          value={localFormData.accionesInclusion.accion2}
                          onChange={(e) => handleInputChange('accionesInclusion', e.target.value, 'accion2')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                            getError('accionInclusion2') ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la segunda acción de inclusión..."
                          maxLength={500}
                          style={{ color: "#000" }}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{getError('accionInclusion2')}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.inclusionAccion2}/2000 caracteres
                          </span>
                        </div>
                      </div>
                    </Campo>
                  )}
                </div>
              </label>
            </div>

            {/* Género */}
            <div className={`border rounded-lg p-4 ${(localFormData.criteriosSeleccionados || []).includes('genero') ? 'border-blue-400 bg-blue-50/30' : 'border-gray-200'}`}>
              <label className="flex items-start space-x-3 cursor-pointer">
                <Campo name="criteriosSeleccionados" className="shrink-0">
                  <input
                    type="checkbox"
                    checked={(localFormData.criteriosSeleccionados || []).includes('genero')}
                    onChange={() => handleCriterioChange('genero')}
                    className="mt-1 w-4 h-4 text-blue-600 focus:ring-blue-500 rounded"
                  />
                </Campo>
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Enfoque de género</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos una acción concreta que asegure que hombres y mujeres tengan las mismas oportunidades en el proyecto y/o proponer medidas efectivas para disminuir inequidades (discriminación, injusticias, desigualdades), brechas (la forma de cuantificar las inequidades, injusticia o discriminación), o barreras (todos aquellos obstáculos que se enfrentan para resolver las inequidades detectadas) si existieran, y concientizar con la comunidad trabajada.
                  </p>
                  
                  {(localFormData.criteriosSeleccionados || []).includes('genero') && (
                    <Campo name="accionGenero" className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Acción con enfoque de género:<Obligatorio />
                      </label>
                      <textarea
                        rows={3}
                        value={localFormData.accionGenero}
                        onChange={(e) => handleInputChange('accionGenero', e.target.value)}
                        className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                          getError('accionGenero') ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="Describa la acción con enfoque de género..."
                        maxLength={500}
                        style={{ color: "#000" }}
                      />
                      <div className="flex justify-between mt-1">
                        <span className="text-red-500 text-sm">{getError('accionGenero')}</span>
                        <span className="text-gray-500 text-sm">
                          {characterCounts.accionGenero}/2000 caracteres
                        </span>
                      </div>
                    </Campo>
                  )}
                </div>
              </label>
            </div>

            {/* Ambiental */}
            <div className={`border rounded-lg p-4 ${(localFormData.criteriosSeleccionados || []).includes('ambiental') ? 'border-blue-400 bg-blue-50/30' : 'border-gray-200'}`}>
              <label className="flex items-start space-x-3 cursor-pointer">
                <Campo name="criteriosSeleccionados" className="shrink-0">
                  <input
                    type="checkbox"
                    checked={(localFormData.criteriosSeleccionados || []).includes('ambiental')}
                    onChange={() => handleCriterioChange('ambiental')}
                    className="mt-1 w-4 h-4 text-blue-600 focus:ring-blue-500 rounded"
                  />
                </Campo>
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Impacto ambiental</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos una medida de reducción del impacto ambiental que genere el proyecto y una respectiva acción concreta de promoción de actitudes del cuidado hacia el medio ambiente (por ejemplo, acciones de educación ambiental, uso eficiente y optimización del agua, las energías sustentables y/o prácticas de conservación y valorización del patrimonio natural).
                  </p>
                  
                  {(localFormData.criteriosSeleccionados || []).includes('ambiental') && (
                    <Campo name="accionesAmbiental" className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Medida de reducción de impacto ambiental:<Obligatorio />
                        </label>
                        <textarea
                          rows={3}
                          value={localFormData.accionesAmbiental.medida}
                          onChange={(e) => handleInputChange('accionesAmbiental', e.target.value, 'medida')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                            getError('medidaAmbiental') ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la medida de reducción de impacto ambiental..."
                          maxLength={500}
                          style={{ color: "#000" }}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{getError('medidaAmbiental')}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.ambientalMedida}/2000 caracteres
                          </span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de promoción del cuidado ambiental:
                        </label>
                        <textarea
                          rows={3}
                          value={localFormData.accionesAmbiental.accion}
                          onChange={(e) => handleInputChange('accionesAmbiental', e.target.value, 'accion')}
                          className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                            getError('accionAmbiental') ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Describa la acción de promoción del cuidado ambiental..."
                          maxLength={500}
                          style={{ color: "#000" }}
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-red-500 text-sm">{getError('accionAmbiental')}</span>
                          <span className="text-gray-500 text-sm">
                            {characterCounts.ambientalAccion}/2000 caracteres
                          </span>
                        </div>
                      </div>
                    </Campo>
                  )}
                </div>
              </label>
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

export default Formulario2B4;