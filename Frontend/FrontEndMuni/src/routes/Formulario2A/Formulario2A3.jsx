import { useNavigate,useOutletContext  } from "react-router-dom";
import styles from "../../css/login.module.css";
import { useState, useEffect } from "react";
import { useForm } from "../../context/numero_context";

const Formulario2A3 = () => {
  const { concursoId } = useOutletContext();
  const [errors, setErrors] = useState({});
  const { updateStepFormData,getFormData } = useForm();
  const existingData = getFormData('form2A').paso3;
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    area_destino: "",
    colaboracion_municipal: "",
    ...existingData.formData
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
      console.log("Concurso ID:", concursoId);
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));
      // Also update in context if needed
      updateStepFormData('form2A', 'paso3', 'concurso_id', concursoId);
    }
  }, [concursoId]);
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

  const handleSelectItem = (item) => {
    const newSelectedItem = item === localFormData.area_destino ? "" : item;
    const newFormData = {
      ...localFormData,
      area_destino: newSelectedItem
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2A','paso3', 'area_destino', newSelectedItem);
    
    if (errors.area_destino) {
      setErrors(prev => ({
        ...prev,
        area_destino: ""
      }));
    }
  };

  const handleCollaborationChange = (e) => {
    const text = e.target.value;
    const newFormData = {
      ...localFormData,
      colaboracion_municipal: text
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2A','paso3', 'colaboracion_municipal', text);
    
    if (errors.colaboracion_municipal) {
      setErrors(prev => ({
        ...prev,
        colaboracion_municipal: ""
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    if (!localFormData.area_destino.trim()) {
      newErrors.area_destino = "Debe seleccionar un área de destino";
    }

    if (!localFormData.colaboracion_municipal.trim()) {
      newErrors.colaboracion_municipal = "Debe describir la forma de colaboración";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const isSelected = (item) => item === localFormData.area_destino;
  const getError = (field) => errors[field];

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-xl font-bold text-blue-800 mb-6 border-b-2 border-blue-200 pb-2">
        III.- AREA DE DESTINO DE SUBVENCIÓN: (Art. 4° Ley N°18.695, sobre
        funciones de las municipalidades)
      </h2>

      
      <div className="mb-4">
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Seleccione el área de destino: *
        </h3>
        
       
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
                        getError("area_destino") ? "border-red-300" : ""
                      }`}
                      onClick={() => handleSelectItem(cell)}
                    >
                      <div className="flex items-start space-x-3">
                        {/* Radio Button */}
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
        
        {getError("area_destino") && (
          <p className="text-red-500 text-xs mt-2">{getError("area_destino")}</p>
        )}
      </div>

     
      {localFormData.area_destino && (
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
          <h3 className="text-lg font-semibold text-green-800 mb-2">
            Área seleccionada:
          </h3>
          <p className="text-green-700 font-medium">{localFormData.area_destino}</p>
        </div>
      )}

      
      <div className="mt-6">
        <label
          htmlFor="colaboracion"
          className="block mb-2 text-sm font-medium text-gray-900"
        >
          INDICAR LA FORMA EN QUE LA INSTITUCIÓN COLABORA DIRECTAMENTE EN EL CUMPLIMIENTO DE LAS FUNCIONES MUNICIPALES: *
        </label>
        <textarea
          id="colaboracion"
          rows="4"
          value={localFormData.colaboracion_municipal}
          onChange={handleCollaborationChange}
          className={`block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border focus:ring-blue-500 focus:border-blue-500 ${
            getError("colaboracion_municipal") ? "border-red-500" : "border-gray-300"
          }`}
          placeholder="Describa cómo su institución colabora con las funciones municipales..."
          style={{ color: "#000" }}
        ></textarea>
        {getError("colaboracion_municipal") && (
          <p className="text-red-500 text-xs mt-1">{getError("colaboracion_municipal")}</p>
        )}
      </div>

      
      <div className="mt-6 text-center text-gray-600 text-sm">
        <p>
          Haga clic en una celda para seleccionarla (solo se puede
          seleccionar una)
        </p>
      </div>
    </div>
  );
};

export default Formulario2A3;