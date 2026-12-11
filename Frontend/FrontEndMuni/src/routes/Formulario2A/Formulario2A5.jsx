import React, { useState, useEffect } from "react";
import { Campo } from "../../components/forms";
import CampoFecha from "../../components/forms/CampoFecha";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom";
import Swal, { avisar } from "../../utils/swal";
import { textoLibre, sinEspacios } from "../../utils/formHelpers";
import { Obligatorio } from "../../components/forms/Obligatorio";
const Formulario2A5 = () => {
  const { concursoId } = useOutletContext();
  const [errors, setErrors] = useState({});
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  const existingData = getFormData("form2A").paso5;
  const { setStepValidation } = useOutletContext();
  const [selectedOption, setSelectedOption] = useState(
    existingData?.formData?.haParticipado ?? null,
  );
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    haParticipado: null, // not answered yet
    historial_proyectos: [
      {
        year: "",
        project: "",
        financing: "",
        amount: "",
        delivery_date: "",
        submission_date: "",
        website: "",
      },
    ],
    ...existingData.formData,
  });
  useEffect(() => {
    if (concursoId) {
      setLocalFormData((prev) => ({
        ...prev,
        concurso_id: concursoId,
      }));
      updateStepFormData("form2A", "paso5", "concurso_id", concursoId);
    }
  }, [concursoId]);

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

  const handleAddRow = () => {
    const newRow = {
      year: "",
      project: "",
      financing: "",
      amount: "",
      delivery_date: "",
      submission_date: "",
      website: "",
    };
    const updatedHistorial = [...localFormData.historial_proyectos, newRow];
    setLocalFormData((prev) => ({
      ...prev,
      historial_proyectos: updatedHistorial,
    }));
    updateStepFormData("form2A", "paso5", "historial_proyectos", updatedHistorial);
  };

  const handleRemoveRow = (indexToRemove) => {
    if (localFormData.historial_proyectos.length <= 1) {
      avisar("Debe tener al menos un proyecto en la tabla.");
      return;
    }

    const filteredHistorial = localFormData.historial_proyectos.filter(
      (_, index) => index !== indexToRemove,
    );

    setLocalFormData((prev) => ({
      ...prev,
      historial_proyectos: filteredHistorial,
    }));

    updateStepFormData(
      "form2A",
      "paso5",
      "historial_proyectos",
      filteredHistorial,
    );
  };

  /**
   * Handles changes for the year input field.
   * @param {number} index - The index of the row being edited.
   * @param {string} value - The 2-digit year value from the input.
   */
  const handleYearChange = (index, value) => {
    const digits = value.replace(/[^0-9]/g, "").slice(0, 2);
    const fullYear = digits ? `20${digits}` : "";

    const updatedHistorial = localFormData.historial_proyectos.map((row, i) => {
      if (i === index) {
        return { ...row, year: fullYear };
      }
      return row;
    });

    const newFormData = {
      ...localFormData,
      historial_proyectos: updatedHistorial,
    };

    setLocalFormData(newFormData);
    updateStepFormData(
      "form2A",
      "paso5",
      "historial_proyectos",
      updatedHistorial,
    );

    if (errors[`year_${index}`]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[`year_${index}`];
        delete newErrors[`delivery_date_${index}`];
        delete newErrors[`submission_date_${index}`];
        return newErrors;
      });
    }
  };

  const handleHaparticipadoChange = async (value) => {
    const hasRealData = localFormData.historial_proyectos.some(
      (project) =>
        project.year ||
        project.project ||
        project.financing ||
        project.amount ||
        project.delivery_date ||
        project.submission_date ||
        project.website,
    );
    // Step 6's documents 6 and 7 (rendiciones and their online constancia) only apply
    // to an organization that took part before: with "No" they are removed too
    const paso6 = getFormData("form2A").paso6 || {};
    const documentosRendicion = ["doc5", "doc6"].filter((k) => paso6.formData?.[k] || paso6.files?.[k]);
    if (value === false && (hasRealData || documentosRendicion.length > 0)) {
      const result = await Swal.fire({
        title: "¿Está seguro?",
        text: documentosRendicion.length > 0
          ? 'Si cambia a «No», se borrarán los proyectos ingresados y los documentos 6 y 7 del paso 6 (rendiciones), que ya no corresponderán.'
          : 'Si cambia a «No», se borrarán todos los proyectos ingresados.',
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#3085d6",
        confirmButtonText: "Sí, borrar",
        cancelButtonText: "Cancelar",
      });
      if (!result.isConfirmed) {
        return;
      }
    }
    setLocalFormData((prev) => ({
      ...prev,
      haParticipado: value,
      historial_proyectos:
        value === false
          ? []
          : [
            {
              year: "",
              project: "",
              financing: "",
              amount: "",
              delivery_date: "",
              submission_date: "",
              website: "",
            },
          ],
    }));
    updateStepFormData("form2A", "paso5", "haParticipado", value);
    if (value === false) {
      documentosRendicion.forEach((k) => {
        updateStepFormData("form2A", "paso6", k, "");
        updateStepFile("form2A", "paso6", k, null);
      });
    }
    updateStepFormData(
      "form2A",
      "paso5",
      "historial_proyectos",
      value === false
        ? []
        : [
          {
            year: "",
            project: "",
            financing: "",
            amount: "",
            delivery_date: "",
            submission_date: "",
            website: "",
          },
        ],
    );
    if (selectedOption !== value) {
      setSelectedOption(value);
    }
    // Answering isn't an error: drop any previous warning. What's missing is
    // reported when the step is validated ("Siguiente" or sending the form).
    setErrors({});
    setStepValidation((prev) => ({ ...prev, paso5: undefined }));
  };
  /**
   * Validates the year when the user moves focus away frolocalFormData.historial_proyectosm the input.
   * @param {number} index - The index of the row to validate.
   */
  const handleYearBlur = (index) => {
    const row = localFormData.historial_proyectos[index];
    let error = null;

    if (row.year) {
      const yearValue = parseInt(row.year, 10);
      const currentSystemYear = new Date().getFullYear();

      if (row.year.length !== 4) {
        error = "Debe ingresar 2 dígitos.";
      } else if (yearValue > currentSystemYear) {
        error = `El año no puede ser futuro.`;
      } else if (yearValue < currentSystemYear - 2) {
        error = `Debe ser de los últimos 3 años.`;
      }
    }

    if (error) {
      setErrors((prev) => ({ ...prev, [`year_${index}`]: error }));
    } else {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[`year_${index}`];
        return newErrors;
      });
    }
  };

  /**
   * Validates date fields to ensure they match the selected year.
   * @param {number} index - The index of the row to validate.
   * @param {'delivery_date' | 'submission_date'} fieldName - The date field to validate.
   */
  const handleDateBlur = (index, fieldName, nuevoValor) => {
    const fila = localFormData.historial_proyectos[index];
    const row = nuevoValor === undefined ? fila : { ...fila, [fieldName]: nuevoValor };
    const dateValue = row[fieldName];
    const yearValue = row.year;
    let error = null;

    if (dateValue) {
      if (!yearValue || errors[`year_${index}`]) {
        error = "Ingrese un año válido primero.";
      } else {
        const dateYear = new Date(dateValue).getUTCFullYear();
        if (dateYear.toString() !== yearValue) {
          error = `La fecha no corresponde al año ${yearValue}.`;
        }
      }
      if (fieldName === "submission_date" && row.delivery_date && !error) {
        const submission = new Date(row.submission_date);
        const delivery = new Date(row.delivery_date);
        if (submission < delivery) {
          error = "No puede ser anterior a la fecha de entrega.";
        }
      }
    }

    if (error) {
      setErrors((prev) => ({ ...prev, [`${fieldName}_${index}`]: error }));
    } else {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[`${fieldName}_${index}`];
        return newErrors;
      });
    }
  };

  /**
   * Handles input changes for all fields and clears existing errors for that field.
   * @param {number} index - The index of the row being edited.
   * @param {string} field - The name of the field to update.
   * @param {string} value - The new value for the field.
   */
  const handleInputChange = (index, field, valor) => {
    // The website has no spaces; project and financing are free text; dates and the amount come already clean
    const value = field === "website" ? sinEspacios(valor)
      : field === "project" || field === "financing" ? textoLibre(valor)
      : valor;
    const updatedHistorial = localFormData.historial_proyectos.map((row, i) => {
      if (i === index) {
        return { ...row, [field]: value };
      }
      return row;
    });

    const newFormData = {
      ...localFormData,
      historial_proyectos: updatedHistorial,
    };

    setLocalFormData(newFormData);
    updateStepFormData(
      "form2A",
      "paso5",
      "historial_proyectos",
      updatedHistorial,
    );

    if (errors[`${field}_${index}`]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[`${field}_${index}`];
        return newErrors;
      });
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    const haParticipado = localFormData?.haParticipado;
    if (typeof haParticipado !== "boolean") {
      newErrors.haParticipado = "Indique si ha participado en programas anteriores.";
      setErrors(newErrors);
      return false;
    }
    if (haParticipado === false) {
      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
    }
    if (haParticipado !== false) {
      // The website is optional: not every organization publishes its rendiciones online
      const hasCompleteData = localFormData.historial_proyectos.some(
        (row) =>
          row.year &&
          row.project &&
          row.financing &&
          row.amount &&
          row.delivery_date &&
          row.submission_date,
      );

      if (!hasCompleteData) {
        newErrors.general =
          "Debe completar al menos un proyecto completo en el historial (todos los campos son obligatorios, salvo el sitio web)";
      }

      localFormData.historial_proyectos.forEach((row, index) => {
        const hasSomeData =
          row.year ||
          row.project ||
          row.financing ||
          row.amount ||
          row.delivery_date ||
          row.submission_date ||
          row.website;

        if (hasSomeData) {
          if (!row.year) {
            newErrors[`year_${index}`] = "Año requerido";
          }
          if (!row.project) {
            newErrors[`project_${index}`] = "Nombre del proyecto requerido";
          }
          if (!row.financing) {
            newErrors[`financing_${index}`] =
              "Origen del financiamiento requerido";
          }
          if (!row.amount) {
            newErrors[`amount_${index}`] = "Monto requerido";
          }
          if (!row.delivery_date) {
            newErrors[`delivery_date_${index}`] = "Fecha de entrega requerida";
          }
          if (!row.submission_date) {
            newErrors[`submission_date_${index}`] =
              "Fecha de presentación requerida";
          }
        }
      });
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const getError = (field, index) => errors[`${field}_${index}`];

  return (
    <div className="w-full mx-auto p-6 bg-white">
      <div className="border border-gray-300 rounded-lg overflow-hidden">
        {/* Section Header */}
        <div className="bg-blue-800 text-white px-4 py-2 text-center">
          <h3 className="text-lg font-bold mb-5">
            ¿Ha participado en programas anteriores?
          </h3>
          <Campo name="haParticipado" className="opciones-si-no">
            {[[true, "Sí", "opcion-si"], [false, "No", "opcion-no"]].map(([valor, texto, color]) => (
              <button
                key={texto}
                type="button"
                onClick={() => handleHaparticipadoChange(valor)}
                className={`opcion-si-no ${color} ${selectedOption === valor ? "opcion-elegida" : selectedOption !== null && selectedOption !== undefined ? "opcion-descartada" : ""}`}
                disabled={selectedOption === valor}
                aria-pressed={selectedOption === valor}
              >
                {selectedOption === valor && <span aria-hidden="true">✓</span>}
                {texto}
              </button>
            ))}
          </Campo>
        </div>
      </div>
      {errors.haParticipado && (
        <p className="text-red-500 text-lg mt-1">{errors.haParticipado}</p>
      )}
      {localFormData.haParticipado && (
        <Campo name="historial_proyectos" className="mt-8">
          {/* Header */}
          <h2 className="text-blue-800 text-lg font-bold mb-2">
            V.- RESEÑA HISTÓRICA DE DESEMPEÑO EN OTROS PROGRAMAS O PROYECTOS
          </h2>
          <p className="text-blue-800 text-sm  mb-6">
            El presente ítem debe reflejar el comportamiento de la organización
            postulante en los últimos tres años, respecto de otros proyectos.
          </p>

          {/* General Error */}
          {errors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600 text-sm">{errors.general}</p>
            </div>
          )}

          {/* Table */}
          <div className="text-black overflow-x-auto border border-gray-300 rounded-lg">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th
                    className="border border-gray-300 px-4 py-2 font-semibold text-center"
                    rowSpan={2}
                  >
                    AÑO<Obligatorio />
                  </th>
                  <th
                    className="border border-gray-300 px-4 py-2 font-semibold text-center"
                    rowSpan={2}
                  >
                    NOMBRE PROYECTO O PROGRAMA<Obligatorio />
                  </th>
                  <th
                    className="border border-gray-300 px-4 py-2 font-semibold text-center"
                    rowSpan={2}
                  >
                    ORIGEN DEL FINANCIAMIENTO<Obligatorio /><br />
                    <span className="text-xs font-normal">
                      (Subvención I.M.A. o aporte de una institución pública)
                    </span>
                  </th>
                  <th
                    className="border border-gray-300 px-4 py-2 font-semibold text-center"
                    rowSpan={2}
                  >
                    MONTO DEL APORTE<Obligatorio />
                  </th>
                  <th
                    className="border border-gray-300 px-4 py-2 font-semibold text-center"
                    rowSpan={2}

                  >
                    FECHA DE ENTREGA DEL APORTE<Obligatorio />
                  </th>
                  <th
                    className="border border-gray-300 px-4 py-2 font-semibold text-center"
                    colSpan={2}
                  >
                    RENDICIONES
                  </th>
                </tr>
                <tr>
                  <th className="border border-gray-300 px-4 py-2 font-semibold text-center">
                    Fecha de presentación de rendición<Obligatorio />
                  </th>
                  <th className="border border-gray-300 px-4 py-2 font-semibold text-center">
                    Sitio web publicación rendición<br />
                    <span className="text-xs font-normal">(opcional)</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {localFormData.historial_proyectos.map((row, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    {/* Year */}
                    <td className="border border-gray-300 p-1 align-top">
                      <div
                        className={`flex items-center justify-center bg-white border border-transparent rounded focus-within:ring-2 ${getError("year", index)
                          ? "ring-red-500"
                          : "focus-within:ring-blue-500"
                          }`}
                      >
                        <span className="text-gray-500 font-mono pl-2">20</span>
                        <input
                          value={row.year ? row.year.substring(2) : ""}
                          onChange={(e) =>
                            handleYearChange(index, e.target.value)
                          }
                          onBlur={() => handleYearBlur(index)}
                          className="w-12 p-2 border-0 focus:outline-none text-left font-mono bg-transparent"
                          maxLength={2}
                          placeholder="AA"
                          style={{ color: "#000" }}
                        />
                      </div>
                      {getError("year", index) && (
                        <p className="text-xs text-red-500 mt-1 text-center">
                          {getError("year", index)}
                        </p>
                      )}
                    </td>

                    {/* Project Name */}
                    <td className="border border-gray-300 p-1">
                      <input
                        type="text"
                        value={row.project}
                        onChange={(e) =>
                          handleInputChange(index, "project", e.target.value)
                        }
                        className="w-full px-3 py-2 border-0 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                        placeholder="Nombre del proyecto..."
                        maxLength={200}
                        style={{ color: "#000" }}
                      />
                      {getError("project", index) && (
                        <p className="text-xs text-red-500 mt-1">
                          {getError("project", index)}
                        </p>
                      )}
                    </td>

                    {/* Financing Source */}
                    <td className="border border-gray-300 p-1">
                      <input
                        type="text"
                        value={row.financing}
                        onChange={(e) =>
                          handleInputChange(index, "financing", e.target.value)
                        }
                        className="w-full px-3 py-2 border-0 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                        placeholder="Fuente de financiamiento..."
                        maxLength={100}
                        style={{ color: "#000" }}
                      />
                      {getError("financing", index) && (
                        <p className="text-xs text-red-500 mt-1">
                          {getError("financing", index)}
                        </p>
                      )}
                    </td>

                    {/* Amount */}
                    <td className="border border-gray-300 p-1">
                      <input
                        type="text"
                        value={row.amount}
                        onChange={(e) =>
                          handleInputChange(index, "amount", e.target.value.replace(/[^0-9]/g, ''))
                        }
                        className="w-full px-3 py-2 border-0 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                        placeholder="Ej: 500000"
                        maxLength={15}
                        style={{ color: "#000" }}
                      />
                      {getError("amount", index) && (
                        <p className="text-xs text-red-500 mt-1">
                          {getError("amount", index)}
                        </p>
                      )}
                    </td>

                    {/* Delivery Date */}
                    <td className="border border-gray-300 p-1 align-top">
                      <div
                        className={`bg-white border border-transparent rounded focus-within:ring-2 ${getError("delivery_date", index)
                          ? "ring-red-500"
                          : "focus-within:ring-blue-500"
                          }`}
                      >
                        <CampoFecha
                          value={row.delivery_date}
                          onChange={(value) => {
                            handleInputChange(index, "delivery_date", value);
                            handleDateBlur(index, "delivery_date", value);
                          }}
                          error={Boolean(getError("delivery_date", index))}
                          ariaLabel="Fecha de entrega"
                          inputClassName="px-3 py-2 border-0 focus:outline-none bg-transparent text-black"
                          min={row.year ? `${row.year}-01-01` : undefined}
                          max={row.year ? `${row.year}-12-31` : undefined}
                        />
                      </div>
                      {getError("delivery_date", index) && (
                        <p className="text-xs text-red-500 mt-1">
                          {getError("delivery_date", index)}
                        </p>
                      )}
                    </td>

                    {/* Submission Date */}
                    <td className="border border-gray-300 p-1 align-top">
                      <div
                        className={`bg-white border border-transparent rounded focus-within:ring-2 ${getError("submission_date", index)
                          ? "ring-red-500"
                          : "focus-within:ring-blue-500"
                          }`}
                      >
                        <CampoFecha
                          value={row.submission_date}
                          onChange={(value) => {
                            handleInputChange(index, "submission_date", value);
                            handleDateBlur(index, "submission_date", value);
                          }}
                          error={Boolean(getError("submission_date", index))}
                          ariaLabel="Fecha de presentación de la rendición"
                          inputClassName="px-3 py-2 border-0 focus:outline-none bg-transparent text-black"
                          min={row.year ? `${row.year}-01-01` : undefined}
                          max={row.year ? `${row.year}-12-31` : undefined}
                        />
                      </div>
                      {getError("submission_date", index) && (
                        <p className="text-xs text-red-500 mt-1">
                          {getError("submission_date", index)}
                        </p>
                      )}
                    </td>

                    {/* Website */}
                    <td className="border border-gray-300 p-1">
                      <input
                        type="text"
                        value={row.website}
                        onChange={(e) =>
                          handleInputChange(index, "website", e.target.value)
                        }
                        className="w-full px-3 py-2 border-0 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                        placeholder="https://..."
                        maxLength={200}
                        style={{ color: "#000" }}
                      />
                      {getError("website", index) && (
                        <p className="text-xs text-red-500 mt-1">
                          {getError("website", index)}
                        </p>
                      )}
                    </td>
                    {localFormData.historial_proyectos.length > 1 && (
                      <td className="border border-gray-300 px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(index)}
                          className="btn-enlace btn-enlace-peligro"
                          title="Eliminar proyecto"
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
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={handleAddRow}
              className="btn btn-secundario flex items-center gap-1"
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
              Agregar proyecto
            </button>
          </div>

          {/* Instructions */}
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-sm text-yellow-800">
              <strong>Instrucciones:</strong> Complete al menos un proyecto con
              todos sus datos (el sitio web de la rendición es opcional). Las filas
              que no use pueden quedar vacías. En la columna "AÑO", escriba los
              últimos dos dígitos de uno de los últimos tres años (ej: 25 para
              2025). Las fechas deben corresponder al año ingresado.
            </p>
          </div>
        </Campo>
      )}
    </div>
  );
};

export default Formulario2A5;
