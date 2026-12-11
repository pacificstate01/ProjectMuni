import { useOutletContext } from "react-router-dom";
import { Campo } from "../../components/forms";
import { useState, useEffect } from "react";
import { useForm } from "../../context/numero_context";
import { Obligatorio } from "../../components/forms/Obligatorio";
import { textoLibre } from "../../utils/formHelpers";

const Formulario2A3 = () => {
  const { concursoId } = useOutletContext();
  const [errors, setErrors] = useState({});
  const { updateStepFormData, getFormData } = useForm();
  const existingData = getFormData("form2A").paso3;
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    areas_destino: [],
    colaboracion_municipal: "",
    ...existingData.formData,
  });
  const tableData = [
    [
      "Educación y Cultura",
      "Salud pública y protección del medio ambiente",
      "Asistencia social, que no refiera a ayuda social.",
      "Capacitación, promoción del empleo y el fomento productivo",
    ],
    [
      "Turismo, deporte y recreación",
      "Gestión de riesgos de desastres en la comuna de Arica.",
      "Urbanización y vialidad urbana y rural (estudios de suelo, diseño de ingeniería, entre otros.)",
      "Construcción de Viviendas sociales e infraestructura sanitarias",
    ],
    [
      "Transporte y tránsito público (que no implique intervención en Bien Nacional de Uso Público).",
      "Promoción derechos de los niños, niñas y adolescentes.",
      "Medidas de prevención social y situacional o en materia de seguridad pública a nivel comunal.",
      "Promoción de la igualdad entre hombres y mujeres.",
    ],
    ["El desarrollo de actividades de interés común en el ámbito local."],
  ];

  useEffect(() => {
    if (concursoId) {
      setLocalFormData((prev) => ({
        ...prev,
        concurso_id: concursoId,
      }));

      updateStepFormData("form2A", "paso3", "concurso_id", concursoId);
    }
  }, [concursoId]);
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === "paso3") {
        const isValid = validateForm();

        const validationEvent = new CustomEvent("stepValidation", {
          detail: {
            step: "paso3",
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

  const handleSelectItem = (item) => {
    if (!item) return;
    const isSelected = localFormData.areas_destino.includes(item);
    let newAreas;
    if (isSelected) {
      if (localFormData.areas_destino.length <= 1) {
        setErrors((prev) => ({
          ...prev,
          areas_destino: "Debe seleccionar al menos 1 área",
        }));
        return;
      } else {
        newAreas = localFormData.areas_destino.filter((a) => a !== item);
        setErrors((prev) => ({ ...prev, areas_destino: "" }));
      }
    } else {
      if (localFormData.areas_destino.length >= 3) {
        setErrors((prev) => ({
          ...prev,
          areas_destino: "Solo puede seleccionar un máximo de 3 áreas",
        }));
        return;
      } else {
        newAreas = [...localFormData.areas_destino, item];
        setErrors((prev) => ({ ...prev, areas_destino: "" }));
      }
    }
    const newFormData = {
      ...localFormData,
      areas_destino: newAreas,
    };
    setLocalFormData(newFormData);
    updateStepFormData("form2A", "paso3", "areas_destino", newAreas);
  };

  const handleCollaborationChange = (e) => {
    const text = textoLibre(e.target.value);
    const newFormData = {
      ...localFormData,
      colaboracion_municipal: text,
    };

    setLocalFormData(newFormData);
    updateStepFormData("form2A", "paso3", "colaboracion_municipal", text);

    if (errors.colaboracion_municipal) {
      setErrors((prev) => ({
        ...prev,
        colaboracion_municipal: "",
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    if (
      !localFormData.areas_destino ||
      localFormData.areas_destino.length === 0
    ) {
      newErrors.areas_destino = "Debe seleccionar al menos 1 área de destino";
    } else if (localFormData.areas_destino.length > 3) {
      newErrors.areas_destino =
        "No puede seleccionar más de 3 áreas de destino";
    }

    if (!localFormData.colaboracion_municipal.trim()) {
      newErrors.colaboracion_municipal =
        "Debe describir la forma de colaboración";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const isSelected = (item) => localFormData.areas_destino.includes(item);
  const getError = (field) => errors[field];

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg">
      <h2 className="text-xl font-bold text-blue-800 mb-6 border-b-2 border-blue-200 pb-2">
        III.- AREA DE DESTINO DE SUBVENCIÓN: (Art. 4° Ley N°18.695, sobre
        funciones de las municipalidades)
      </h2>

      <Campo name="areas_destino" className="mb-4">
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Seleccione las áreas de destino:<Obligatorio />
        </h3>

        <div className="mb-3 flex flex-wrap items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700">
              Seleccionadas: {localFormData.areas_destino.length}/3
            </span>
            {localFormData.areas_destino.length === 0 && (
              <span className="text-xs text-red-500 bg-red-50 px-2 py-1 rounded">
                Mínimo 1
              </span>
            )}
            {localFormData.areas_destino.length === 3 && (
              <span className="text-xs text-yellow-600 bg-yellow-50 px-2 py-1 rounded">
                Máximo alcanzado
              </span>
            )}
          </div>

          
          {localFormData.areas_destino.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2 sm:mt-0">
              {localFormData.areas_destino.map((area, idx) => (
                <span
                  key={idx}
                  className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full"
                >
                  {area.length > 30 ? area.substring(0, 30) + "..." : area}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-hidden border border-gray-300 rounded-lg">
          <table className="w-full">
            <tbody>
              {tableData.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="border-b border-gray-300 last:border-b-0"
                >
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={`p-4 border-r border-gray-300 last:border-r-0 cursor-pointer hover:bg-blue-50 transition-colors ${
                        isSelected(cell)
                          ? "bg-blue-100 border-blue-300"
                          : "bg-white"
                      } ${
                        getError("areas_destino") ? "border-red-300" : ""
                      } ${!isSelected(cell) && localFormData.areas_destino.length >= 3 ? "opacity-50 cursor-not-allowed" : ""}`}
                      onClick={() => {
                        if (
                          !isSelected(cell) &&
                          localFormData.areas_destino.length >= 3
                        ) {
                          return; 
                        }
                        handleSelectItem(cell);
                      }}
                    >
                      <div className="flex items-start space-x-3">
                        <div
                          className={`flex-shrink-0 w-5 h-5 mt-1 rounded-full border-2 flex items-center justify-center ${
                            isSelected(cell)
                              ? "bg-blue-500 border-blue-500"
                              : "border-gray-400"
                          }`}
                        >
                          {isSelected(cell) && (
                            <div className="w-2 h-2 bg-white rounded-full"></div>
                          )}
                        </div>

                        <span
                          className={`text-sm leading-relaxed ${
                            isSelected(cell)
                              ? "text-blue-800 font-medium"
                              : "text-gray-700"
                          }`}
                        >
                          {cell}
                        </span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {getError("areas_destino") && (
          <p className="text-red-500 text-xs mt-2">
            {getError("areas_destino")}
          </p>
        )}
      </Campo>

      {localFormData.areas_destino.length > 0 && (
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
          <h3 className="text-lg font-semibold text-green-800 mb-3">
            Áreas seleccionadas ({localFormData.areas_destino.length}/3):
          </h3>
          <div className="space-y-2">
            {localFormData.areas_destino.map((area, index) => (
              <div key={index} className="flex items-start space-x-2">
                <span className="text-green-700 font-medium">•</span>
                <p className="text-green-700">{area}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <Campo name="colaboracion_municipal" className="mt-6">
        <label
          htmlFor="colaboracion"
          className="block mb-2 text-sm font-medium text-gray-900"
        >
          INDICAR LA FORMA EN QUE LA INSTITUCIÓN COLABORA DIRECTAMENTE EN EL
          CUMPLIMIENTO DE LAS FUNCIONES MUNICIPALES:<Obligatorio />
        </label>
        <textarea
          id="colaboracion"
          rows="4"
          value={localFormData.colaboracion_municipal}
          onChange={handleCollaborationChange}
          className={`block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border focus:ring-blue-500 focus:border-blue-500 ${
            getError("colaboracion_municipal")
              ? "border-red-500"
              : "border-gray-300"
          }`}
          placeholder="Describa cómo su institución colabora con las funciones municipales..."
          maxLength={2000}
          style={{ color: "#000" }}
        ></textarea>
        {getError("colaboracion_municipal") && (
          <p className="text-red-500 text-xs mt-1">
            {getError("colaboracion_municipal")}
          </p>
        )}
      </Campo>

      <div className="mt-6 text-center text-gray-600 text-sm">
        <p>Haga clic en las celdas para seleccionarlas (mínimo 1, máximo 3)</p>
        {localFormData.areas_destino.length === 3 && (
          <p className="text-yellow-600 mt-1">
            ✓ Ha alcanzado el máximo de selecciones
          </p>
        )}
      </div>
    </div>
  );
};

export default Formulario2A3;
