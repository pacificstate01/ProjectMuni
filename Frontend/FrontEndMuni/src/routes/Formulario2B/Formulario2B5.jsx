import React, { useState, useEffect } from "react";
import { avisar } from '../../utils/swal';
import { Campo } from "../../components/forms";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom";
import { soloLetras } from "../../utils/formHelpers";
import { Obligatorio } from "../../components/forms/Obligatorio";
const Formulario2B5 = () => {
  const { updateStepFormData, getFormData } = useForm();

  const existingData = getFormData("form2B")?.paso5 || {};
  const { concursoId } = useOutletContext();

  const initializeActividades = () => {
    if (existingData?.formData?.actividades?.length > 0) {
      return existingData.formData.actividades;
    }
    return [
      {
        actividad: "",
        fechaInicio: "",
        fechaTermino: "",
        responsable: "",
        antecedente: "",
      },
    ];
  };

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    actividades: initializeActividades(),
    planDifusion: {
      registroFotografico: "",
      mediosDifusion: "",
      hitoComunicacional: "",
    },
    ...existingData.formData,
  });

  useEffect(() => {
    if (concursoId) {
      setLocalFormData((prev) => ({
        ...prev,
        concurso_id: concursoId,
      }));
      updateStepFormData("form2B", "paso5", "concurso_id", concursoId);
    }
  }, [concursoId]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === "paso5") {
        const isValid = validateForm();

        const validationEvent = new CustomEvent("stepValidation", {
          detail: {
            step: "paso5",
            isValid: isValid,
            errors: errors,
          },
        });
        window.dispatchEvent(validationEvent);
      }
    };

    window.addEventListener("validateStep", handleValidateStep);
    return () => {
      window.removeEventListener("validateStep", handleValidateStep);
    };
  }, [localFormData, errors]);

  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, "");
  };

  const validateForm = () => {
    const newErrors = {};
    let hasAtLeastOneActivity = false;
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    localFormData.actividades.forEach((actividad, index) => {
      const hasData =
        actividad.actividad.trim() ||
        actividad.fechaInicio ||
        actividad.fechaTermino ||
        actividad.responsable.trim();

      if (hasData) {
        hasAtLeastOneActivity = true;

        // Validate actividad description
        if (!actividad.actividad.trim()) {
          newErrors[`actividad_${index}`] =
            "La descripción de la actividad es obligatoria";
        } else if (actividad.actividad.trim().length < 10) {
          newErrors[`actividad_${index}`] =
            "La descripción debe tener al menos 10 caracteres";
        } else if (actividad.actividad.trim().length > 200) {
          newErrors[`actividad_${index}`] =
            "La descripción no puede exceder los 200 caracteres";
        }

        // Validate fecha inicio
        if (!actividad.fechaInicio || actividad.fechaInicio.length < 7 || actividad.fechaInicio.startsWith('-') || actividad.fechaInicio.endsWith('-')) {
          newErrors[`fechaInicio_${index}`] =
            "La fecha de inicio (mes y año) es obligatoria";
        }

        // Validate fecha término
        if (!actividad.fechaTermino || actividad.fechaTermino.length < 7 || actividad.fechaTermino.startsWith('-') || actividad.fechaTermino.endsWith('-')) {
          newErrors[`fechaTermino_${index}`] =
            "La fecha de término (mes y año) es obligatoria";
        } else if (!newErrors[`fechaInicio_${index}`] && !newErrors[`fechaTermino_${index}`]) {
          const inicio = new Date(actividad.fechaInicio + '-01');
          const termino = new Date(actividad.fechaTermino + '-01');
          if (termino < inicio) {
            newErrors[`fechaTermino_${index}`] =
              "La fecha de término no puede ser anterior a la fecha de inicio";
          }
        }

        // Validate responsable
        if (!actividad.responsable.trim()) {
          newErrors[`responsable_${index}`] = "El responsable es obligatorio";
        } else if (actividad.responsable.trim().length < 3) {
          newErrors[`responsable_${index}`] =
            "El nombre del responsable debe tener al menos 3 caracteres";
        } else if (actividad.responsable.trim().length > 100) {
          newErrors[`responsable_${index}`] =
            "El nombre no puede exceder los 100 caracteres";
        }

        // Validate antecedente (optional but with length limits)
        if (actividad.antecedente.trim().length > 200) {
          newErrors[`antecedente_${index}`] =
            "Los antecedentes no pueden exceder los 200 caracteres";
        }
      }
    });

    if (!hasAtLeastOneActivity) {
      newErrors.actividad_0 = "Debe completar al menos una actividad";
    }

    // Validate plan de difusión
    if (!localFormData.planDifusion.registroFotografico.trim()) {
      newErrors.registroFotografico =
        "El plan de registro fotográfico es obligatorio";
    } else if (
      localFormData.planDifusion.registroFotografico.trim().length < 20
    ) {
      newErrors.registroFotografico =
        "La descripción debe tener al menos 20 caracteres";
    } else if (
      localFormData.planDifusion.registroFotografico.trim().length > 500
    ) {
      newErrors.registroFotografico =
        "La descripción no puede exceder los 500 caracteres";
    }

    if (!localFormData.planDifusion.mediosDifusion.trim()) {
      newErrors.mediosDifusion = "Los medios de difusión son obligatorios";
    } else if (localFormData.planDifusion.mediosDifusion.trim().length < 20) {
      newErrors.mediosDifusion =
        "La descripción debe tener al menos 20 caracteres";
    } else if (localFormData.planDifusion.mediosDifusion.trim().length > 500) {
      newErrors.mediosDifusion =
        "La descripción no puede exceder los 500 caracteres";
    }

    if (!localFormData.planDifusion.hitoComunicacional.trim()) {
      newErrors.hitoComunicacional = "El hito comunicacional es obligatorio";
    } else if (
      localFormData.planDifusion.hitoComunicacional.trim().length < 20
    ) {
      newErrors.hitoComunicacional =
        "La descripción debe tener al menos 20 caracteres";
    } else if (
      localFormData.planDifusion.hitoComunicacional.trim().length > 500
    ) {
      newErrors.hitoComunicacional =
        "La descripción no puede exceder los 500 caracteres";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAddRow = () => {
  const newRow = {
    actividad: "",
    fechaInicio: "",
    fechaTermino: "",
    responsable: "",
    antecedente: "",
  };

  // Calculate once
  const updatedActividades = [...localFormData.actividades, newRow];

  setLocalFormData((prev) => ({
    ...prev,
    actividades: updatedActividades,
  }));

  // Use the same calculated value
  updateStepFormData("form2B", "paso5", "actividades", updatedActividades);
};

  const handleRemoveRow = (indexToRemove) => {
  if (localFormData.actividades.length <= 1) {
    avisar("Debe tener al menos una actividad");
    return;
  }

  const filteredActividades = localFormData.actividades.filter(
    (_, index) => index !== indexToRemove,
  );

  setLocalFormData((prev) => ({
    ...prev,
    actividades: filteredActividades,
  }));

  
  updateStepFormData("form2B", "paso5", "actividades", filteredActividades);
};

  const handleActividadChange = (index, field, value) => {
    const nuevasActividades = [...localFormData.actividades];

    if (field === "responsable") {
      nuevasActividades[index] = {
        ...nuevasActividades[index],
        [field]: soloLetras(value),
      };
    } else if (
      field === "actividad" ||
      field === "antecedente"
    ) {
      nuevasActividades[index] = {
        ...nuevasActividades[index],
        [field]: validateText(value),
      };
    } else {
      nuevasActividades[index] = {
        ...nuevasActividades[index],
        [field]: value,
      };
    }

    const newFormData = {
      ...localFormData,
      actividades: nuevasActividades,
    };

    setLocalFormData(newFormData);
    updateStepFormData("form2B", "paso5", "actividades", nuevasActividades);

    const errorKey = `${field}_${index}`;
    if (errors[errorKey]) {
      setErrors((prev) => ({
        ...prev,
        [errorKey]: "",
      }));
    }
  };

  const handlePlanDifusionChange = (field, value) => {
    const cleanedValue = validateText(value);

    const newPlanDifusion = {
      ...localFormData.planDifusion,
      [field]: cleanedValue,
    };

    const newFormData = {
      ...localFormData,
      planDifusion: newPlanDifusion,
    };

    setLocalFormData(newFormData);
    updateStepFormData("form2B", "paso5", "planDifusion", newPlanDifusion);

    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: "",
      }));
    }
  };

  const characterCounts = {
    registroFotografico: localFormData.planDifusion.registroFotografico.length,
    mediosDifusion: localFormData.planDifusion.mediosDifusion.length,
    hitoComunicacional: localFormData.planDifusion.hitoComunicacional.length,
  };

  const getError = (field, index = null) => {
    const errorKey = index !== null ? `${field}_${index}` : field;
    return errors[errorKey];
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 6. PLAN DE ACCIÓN Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">6. PLAN DE ACCIÓN</h3>
          </div>
          <Campo name="actividades" className="p-6">
            <p className="text-gray-700 mb-6">
              Describa las actividades, según orden cronológico en que se
              desarrollarán, las fechas estimadas de realización, la persona
              responsable de implementarlas y cualquier otro dato relevante.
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
                      Descripción de la Actividad<Obligatorio />
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Fecha estimada de inicio<Obligatorio />
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Fecha estimada de término<Obligatorio />
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Responsable<Obligatorio />
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Otro antecedente
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {localFormData.actividades.map((actividad, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-4 py-2 font-medium text-gray-700">
                        {index + 1}.
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.actividad}
                          onChange={(e) =>
                            handleActividadChange(
                              index,
                              "actividad",
                              e.target.value,
                            )
                          }
                          className={`w-full border-0 focus:ring-0 focus:outline-none ${
                            getError("actividad", index) ? "bg-red-50" : ""
                          }`}
                          placeholder="Descripción de la actividad"
                          maxLength={200}
                          style={{ color: "#000" }}
                        />
                        {getError("actividad", index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError("actividad", index)}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <div className="flex gap-2">
                          <select
                            value={actividad.fechaInicio?.split('-')[1] || ''}
                            onChange={(e) => {
                              const year = actividad.fechaInicio?.split('-')[0] || '';
                              const val = `${year}-${e.target.value}`;
                              handleActividadChange(index, 'fechaInicio', val === '-' ? '' : val);
                            }}
                            className={`flex-1 border rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                              getError('fechaInicio', index) ? 'border-red-500 bg-red-50' : 'border-gray-300'
                            }`}
                            style={{ color: '#000' }}
                          >
                            <option value="">Mes</option>
                            {['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].map((m, i) => (
                              <option key={i} value={String(i+1).padStart(2,'0')}>{m}</option>
                            ))}
                          </select>
                          <select
                            value={actividad.fechaInicio?.split('-')[0] || ''}
                            onChange={(e) => {
                              const month = actividad.fechaInicio?.split('-')[1] || '';
                              const val = `${e.target.value}-${month}`;
                              handleActividadChange(index, 'fechaInicio', val === '-' ? '' : val);
                            }}
                            className={`w-24 border rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                              getError('fechaInicio', index) ? 'border-red-500 bg-red-50' : 'border-gray-300'
                            }`}
                            style={{ color: '#000' }}
                          >
                            <option value="">Año</option>
                            {[new Date().getFullYear(), new Date().getFullYear() + 1].map(y => (
                              <option key={y} value={y}>{y}</option>
                            ))}
                          </select>
                        </div>
                        {getError('fechaInicio', index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError('fechaInicio', index)}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <div className="flex gap-2">
                          <select
                            value={actividad.fechaTermino?.split('-')[1] || ''}
                            onChange={(e) => {
                              const year = actividad.fechaTermino?.split('-')[0] || '';
                              const val = `${year}-${e.target.value}`;
                              handleActividadChange(index, 'fechaTermino', val === '-' ? '' : val);
                            }}
                            className={`flex-1 border rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                              getError('fechaTermino', index) ? 'border-red-500 bg-red-50' : 'border-gray-300'
                            }`}
                            style={{ color: '#000' }}
                          >
                            <option value="">Mes</option>
                            {['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].map((m, i) => (
                              <option key={i} value={String(i+1).padStart(2,'0')}>{m}</option>
                            ))}
                          </select>
                          <select
                            value={actividad.fechaTermino?.split('-')[0] || ''}
                            onChange={(e) => {
                              const month = actividad.fechaTermino?.split('-')[1] || '';
                              const val = `${e.target.value}-${month}`;
                              handleActividadChange(index, 'fechaTermino', val === '-' ? '' : val);
                            }}
                            className={`w-24 border rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                              getError('fechaTermino', index) ? 'border-red-500 bg-red-50' : 'border-gray-300'
                            }`}
                            style={{ color: '#000' }}
                          >
                            <option value="">Año</option>
                            {[new Date().getFullYear(), new Date().getFullYear() + 1].map(y => (
                              <option key={y} value={y}>{y}</option>
                            ))}
                          </select>
                        </div>
                        {getError('fechaTermino', index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError('fechaTermino', index)}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.responsable}
                          onChange={(e) =>
                            handleActividadChange(
                              index,
                              "responsable",
                              e.target.value,
                            )
                          }
                          className={`w-full border-0 focus:ring-0 focus:outline-none ${
                            getError("responsable", index) ? "bg-red-50" : ""
                          }`}
                          placeholder="Nombre del responsable"
                          maxLength={100}
                          style={{ color: "#000" }}
                        />
                        {getError("responsable", index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError("responsable", index)}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.antecedente}
                          onChange={(e) =>
                            handleActividadChange(
                              index,
                              "antecedente",
                              e.target.value,
                            )
                          }
                          className={`w-full border-0 focus:ring-0 focus:outline-none ${
                            getError("antecedente", index) ? "bg-red-50" : ""
                          }`}
                          placeholder="Otros antecedentes"
                          maxLength={200}
                          style={{ color: "#000" }}
                        />
                        {getError("antecedente", index) && (
                          <div className="text-red-500 text-xs mt-1">
                            {getError("antecedente", index)}
                          </div>
                        )}
                      </td>
                      {localFormData.actividades.length > 1 && (
                        <td className="border border-gray-300 px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(index)}
                            className="text-red-500 hover:text-red-700"
                            title="Eliminar actividad"
                          >
                            <svg
                              className="w-5 h-5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                              />
                            </svg>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors text-sm font-medium flex items-center gap-1"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  Agregar Actividad
                </button>
              </div>
            </div>
          </Campo>
        </div>

        {/* 7. PLAN DE DIFUSIÓN Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">7. PLAN DE DIFUSIÓN</h3>
          </div>
          <Campo name="planDifusion" className="p-6">
            <p className="text-gray-700 mb-4">
              Describa un plan de difusión que contemple registro fotográfico de
              las actividades involucradas al proyecto, los medios de difusión
              de los mismos y que incluya al menos un hito comunicaciones en el
              que se convoque y mencione a la Municipalidad de Árica como origen
              del financiamiento (afiches, lienzos, invitaciones, etc.)
            </p>

            <div className="space-y-6">
              {/* Registro fotográfico */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Registro Fotográfico:<Obligatorio />
                </label>
                <textarea
                  rows={3}
                  value={localFormData.planDifusion.registroFotografico}
                  onChange={(e) =>
                    handlePlanDifusionChange(
                      "registroFotografico",
                      e.target.value,
                    )
                  }
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError("registroFotografico")
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                  placeholder="Describa el plan de registro fotográfico de las actividades..."
                  maxLength={500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">
                    {getError("registroFotografico")}
                  </span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.registroFotografico}/500 caracteres
                  </span>
                </div>
              </div>

              {/* Medios de difusión */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Medios de Difusión:<Obligatorio />
                </label>
                <textarea
                  rows={3}
                  value={localFormData.planDifusion.mediosDifusion}
                  onChange={(e) =>
                    handlePlanDifusionChange("mediosDifusion", e.target.value)
                  }
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError("mediosDifusion")
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                  placeholder="Describa los medios de difusión que utilizará (redes sociales, prensa, radio, etc.)..."
                  maxLength={500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">
                    {getError("mediosDifusion")}
                  </span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.mediosDifusion}/500 caracteres
                  </span>
                </div>
              </div>

              {/* Hito comunicacional */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Hito Comunicacional - Mención a Municipalidad de Árica:<Obligatorio />
                </label>
                <textarea
                  rows={3}
                  value={localFormData.planDifusion.hitoComunicacional}
                  onChange={(e) =>
                    handlePlanDifusionChange(
                      "hitoComunicacional",
                      e.target.value,
                    )
                  }
                  className={`w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical ${
                    getError("hitoComunicacional")
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                  placeholder="Describa al menos un hito donde se mencione a la Municipalidad de Árica como origen del financiamiento..."
                  maxLength={500}
                  style={{ color: "#000" }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-red-500 text-sm">
                    {getError("hitoComunicacional")}
                  </span>
                  <span className="text-gray-500 text-sm">
                    {characterCounts.hitoComunicacional}/500 caracteres
                  </span>
                </div>
              </div>
            </div>
          </Campo>
        </div>

        {/* Note: Navigation buttons are now handled by the parent Form2BLayout */}
        <div className="text-center text-gray-600 text-sm">
          <p>
            Use los botones "Siguiente" y "Atrás" en la parte inferior del
            formulario para navegar
          </p>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B5;
