import React, { useState, useEffect } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useForm } from "../../context/numero_context";

const Formulario2A4 = () => {
  const { concursoId } = useOutletContext();
  const [errors, setErrors] = useState({});
  const { updateStepFormData,getFormData } = useForm();
  const existingData = getFormData('form2A').paso4;

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    monto_total: "",
    numero_cuotas: "",
    plazo_maximo: "",
    programa_caja: {
      enero: "",
      febrero: "",
      marzo: "",
      abril: "",
      mayo: "",
      junio: "",
      julio: "",
      agosto: "",
      septiembre: "",
      octubre: "",
      noviembre: "",
      diciembre: ""
    },
    ...existingData.formData
  });
  useEffect(() => {
    if (concursoId) {
      console.log("Concurso ID:", concursoId);
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));
      // Also update in context if needed
      updateStepFormData('form2A', 'paso4', 'concurso_id', concursoId);
    }
  }, [concursoId]);

  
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

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (value === "" || /^\d*$/.test(value)) {
      const newFormData = {
        ...localFormData,
        [name]: value,
      };
      setLocalFormData(newFormData);
      updateStepFormData('form2A','paso4', name, value);
      
      if (errors[name]) {
        setErrors(prev => ({ ...prev, [name]: "" }));
      }
    }
  };

  const handleNumeroCuotasChange = (e) => {
    const { value } = e.target;

    if ((value === "" || /^\d*$/.test(value)) && value.length <= 1) {
      const newFormData = {
        ...localFormData,
        numero_cuotas: value,
      };
      setLocalFormData(newFormData);
      updateStepFormData('form2A','paso4', 'numero_cuotas', value);

      
      if (value === "") {
        setErrors(prev => ({ ...prev, numero_cuotas: "" }));
      } else {
        const numValue = parseInt(value, 10);
        if (numValue < 1 || numValue > 6) {
          setErrors(prev => ({ ...prev, numero_cuotas: "Por favor ingrese un número entre 1 y 6." }));
        } else {
          setErrors(prev => ({ ...prev, numero_cuotas: "" }));
        }
      }
    }
  };

  const handleProgramaCajaChange = (e) => {
    const { name, value } = e.target;
    if (value === "" || /^\d*$/.test(value)) {
      const newProgramaCaja = {
        ...localFormData.programa_caja,
        [name]: value,
      };
      const newFormData = {
        ...localFormData,
        programa_caja: newProgramaCaja,
      };
      setLocalFormData(newFormData);
      updateStepFormData('form2A','paso4', 'programa_caja', newProgramaCaja);
    }
  };

  const handlePlazoMaximoChange = (plazo) => {
    const newFormData = {
      ...localFormData,
      plazo_maximo: plazo,
    };
    setLocalFormData(newFormData);
    updateStepFormData('form2A','paso4', 'plazo_maximo', plazo);
    
    if (errors.plazo_maximo) {
      setErrors(prev => ({ ...prev, plazo_maximo: "" }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    // Required field validation
    if (!localFormData.monto_total.trim()) {
      newErrors.monto_total = "Monto total requerido";
    }

    if (!localFormData.numero_cuotas.trim()) {
      newErrors.numero_cuotas = "Número de cuotas requerido";
    } else {
      const numValue = parseInt(localFormData.numero_cuotas, 10);
      if (numValue < 1 || numValue > 6) {
        newErrors.numero_cuotas = "Por favor ingrese un número entre 1 y 6.";
      }
    }

    if (!localFormData.plazo_maximo.trim()) {
      newErrors.plazo_maximo = "Debe seleccionar un plazo máximo";
    }

    // Validate that programa_caja total matches monto_total if cuotas > 1
    if (localFormData.numero_cuotas && parseInt(localFormData.numero_cuotas) > 1) {
      const totalProgramaCaja = calculateTotal();
      const montoTotal = parseFloat(localFormData.monto_total) || 0;
      
      if (totalProgramaCaja !== montoTotal) {
        newErrors.programa_caja = "El total del programa de caja debe coincidir con el monto total solicitado";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const calculateTotal = () => {
    const values = Object.values(localFormData.programa_caja);
    return values.reduce((total, value) => total + (parseFloat(value) || 0), 0);
  };

  const getError = (field) => errors[field];

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg shadow-md font-sans">
      <h2 className="text-blue-800 text-xl font-bold mb-6 text-center border-b pb-2">
        IV.- DETALLE MONTO Y CUOTA DE LA SUBVENCIÓN:
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Monto Total */}
          <div className={`border rounded-lg p-4 bg-gray-50 ${
            getError("monto_total") ? "border-red-500" : "border-gray-300"
          }`}>
            <div className="flex justify-between items-center mb-2">
              <span className="font-medium text-gray-700">
                1. Monto Total solicitado: *
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              name="monto_total"
              value={localFormData.monto_total}
              onChange={handleInputChange}
              className="w-full h-8 px-2 border border-gray-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ingrese monto total"
              style={{ color: "#000" }}
            />
            {getError("monto_total") && (
              <p className="text-red-500 text-xs mt-1">{getError("monto_total")}</p>
            )}
          </div>

          {/* Número de cuotas */}
          <div className={`border rounded-lg p-4 bg-gray-50 ${
            getError("numero_cuotas") ? "border-red-500" : "border-gray-300"
          }`}>
            <div className="flex justify-between items-center mb-2">
              <span className="font-medium text-gray-700">
                2. Número de cuotas (Máx. 6): *
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              name="numero_cuotas"
              value={localFormData.numero_cuotas}
              onChange={handleNumeroCuotasChange}
              className="w-full h-8 px-2 border border-gray-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="1-6"
              style={{ color: "#000" }}
            />
            {getError("numero_cuotas") && (
              <p className="text-red-500 text-xs mt-1">{getError("numero_cuotas")}</p>
            )}
          </div>

          {/* Plazo máximo */}
          <div className={`border rounded-lg p-4 bg-gray-50 ${
            getError("plazo_maximo") ? "border-red-500" : "border-gray-300"
          }`}>
            <div className="mb-2">
              <span className="font-medium text-gray-700">
                4. Plazo máximo de rendición: (marque 1 opción) *
              </span>
            </div>
            <div className="space-y-2 mt-3">
              {[
                "10 días hábiles antes de la siguiente cuota.",
                "20 días hábiles a partir del término de la ejecución del programa o proyecto (N°7 del Formulario F-2.B).",
              ].map((plazo) => (
                <label key={plazo} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="plazo_maximo"
                    value={plazo}
                    checked={localFormData.plazo_maximo === plazo}
                    onChange={() => handlePlazoMaximoChange(plazo)}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-gray-600">{plazo}</span>
                </label>
              ))}
            </div>
            {getError("plazo_maximo") && (
              <p className="text-red-500 text-xs mt-1">{getError("plazo_maximo")}</p>
            )}
          </div>
        </div>

        {/* Programa de Caja */}
        <div className={`border rounded-lg p-4 bg-gray-50 ${
          getError("programa_caja") ? "border-red-500" : "border-gray-300"
        }`}>
          <h3 className="font-bold mb-4 text-center text-gray-700">
            3. Programa de Caja: *
          </h3>
          <div className="space-y-3">
            {Object.entries(localFormData.programa_caja).map(([month, value]) => (
              <div
                key={month}
                className="flex justify-between items-center border-b border-gray-200 pb-2"
              >
                <span className="font-medium text-gray-700 capitalize">
                  {month}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  name={month}
                  value={value}
                  onChange={handleProgramaCajaChange}
                  className="w-32 h-6 px-2 border border-gray-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  placeholder="$"
                  style={{ color: "#000" }}
                />
              </div>
            ))}
            <div className="flex justify-between items-center border-t border-gray-400 pt-2 font-bold mt-2">
              <span className="text-gray-700">Total anual</span>
              <div className="w-32 h-6 px-2 border border-gray-300 rounded bg-gray-200 flex items-center justify-end text-sm font-normal">
                ${calculateTotal().toLocaleString()}
              </div>
            </div>
          </div>
          {getError("programa_caja") && (
            <p className="text-red-500 text-xs mt-2">{getError("programa_caja")}</p>
          )}
        </div>
      </div>

      {/* Notes Section */}
      <div className="mt-8 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <p className="text-sm font-semibold mb-2 text-gray-700">NOTAS:</p>
        <ul className="text-sm space-y-1 text-gray-600 list-disc list-inside">
          <li>
            Si se solicita cuotas definir su distribución según cuadro N°3,
            Programa de Caja.
          </li>
          <li>
            Respecto de subvenciones extraordinarias, la primera cuota no podrá
            fijarse en el mes de enero.
          </li>
        </ul>
      </div>
    </div>
  );
};

export default Formulario2A4;