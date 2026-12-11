import React, { useState, useEffect } from "react";
import { Campo } from "../../components/forms";
import { useOutletContext } from "react-router-dom";
import { useForm } from "../../context/numero_context";
import { Obligatorio } from "../../components/forms/Obligatorio";

const Formulario2A4 = () => {
  const { concursoId } = useOutletContext();
  const [errors, setErrors] = useState({});
  const { updateStepFormData, getFormData } = useForm();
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
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));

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

  const formatCurrency = (val) => {
    if (val === undefined || val === null) return "";
    const digits = val.toString().replace(/\D/g, "");
    if (!digits) return "";
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const parseCurrency = (val) => {
    if (!val) return 0;
    return parseInt(val.toString().replace(/\./g, ""), 10) || 0;
  };

  // Whole pesos, digits only: up to 15 (with their dots, the 20 characters the server takes)
  const MAX_DIGITOS_MONTO = 15;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const rawValue = value.replace(/\./g, "");
    if (rawValue === "" || (/^\d*$/.test(rawValue) && rawValue.length <= MAX_DIGITOS_MONTO)) {
      const formatted = name === 'monto_total' ? formatCurrency(rawValue) : rawValue;
      const newFormData = {
        ...localFormData,
        [name]: formatted,
      };
      setLocalFormData(newFormData);
      updateStepFormData('form2A', 'paso4', name, formatted);

      if (errors[name]) {
        setErrors(prev => ({ ...prev, [name]: "" }));
      }
    }
  };

  const handleProgramaCajaChange = (e) => {
    const { name, value } = e.target;
    const rawValue = value.replace(/\./g, "");
    if (rawValue === "" || (/^\d*$/.test(rawValue) && rawValue.length <= MAX_DIGITOS_MONTO)) {
      const formatted = formatCurrency(rawValue);
      const newProgramaCaja = {
        ...localFormData.programa_caja,
        [name]: formatted,
      };
      const activeCount = countActiveMonths(newProgramaCaja)
      if (activeCount <= 6) {
        const activeCountString = activeCount.toString();
        const newFormData = {
          ...localFormData,
          numero_cuotas: activeCountString,
          programa_caja: newProgramaCaja,
        };
        setLocalFormData(newFormData);
        updateStepFormData('form2A', 'paso4', 'programa_caja', newProgramaCaja);
        updateStepFormData('form2A', 'paso4', 'numero_cuotas', activeCountString);
      }
      else {
        setErrors(prev => ({ ...prev, numero_cuotas: "No puede exceder 6 meses" }));
      }
    }
  };

  const handlePlazoMaximoChange = (plazo) => {
    const newFormData = {
      ...localFormData,
      plazo_maximo: plazo,
    };
    setLocalFormData(newFormData);
    updateStepFormData('form2A', 'paso4', 'plazo_maximo', plazo);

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
    if (!localFormData.monto_total.toString().trim()) {
      newErrors.monto_total = "Monto total requerido";
    }

    if (!localFormData.plazo_maximo.trim()) {
      newErrors.plazo_maximo = "Debe seleccionar un plazo máximo";
    }
    if (countActiveMonths(localFormData.programa_caja) > 6) {
      newErrors.numero_cuotas = "No puede exceder 6 meses";
    }

    const totalProgramaCaja = calculateTotal();
    const montoTotal = parseCurrency(localFormData.monto_total);

    if (totalProgramaCaja !== montoTotal) {
      newErrors.programa_caja = "El total del programa de caja debe coincidir con el monto total solicitado";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  const countActiveMonths = (programaCajaObject = localFormData.programa_caja) => {
    const values = Object.values(programaCajaObject)
    let count = 0
    values.forEach(element => {
      let val = parseCurrency(element);
      if (val > 0) {
        count = count + 1
      }
    });
    return count;
  }
  const calculateTotal = () => {
    const values = Object.values(localFormData.programa_caja);
    return values.reduce((total, value) => total + parseCurrency(value), 0);
  };

  const getError = (field) => errors[field];

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg font-sans">
      <h2 className="text-blue-800 text-xl font-bold mb-6 text-center border-b pb-2">
        IV.- DETALLE MONTO Y CUOTA DE LA SUBVENCIÓN:
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Monto Total */}
          <Campo name="monto_total" className={`border rounded-lg p-4 bg-gray-50 ${getError("monto_total") ? "border-red-500" : "border-gray-300"
            }`}>
            <div className="flex justify-between items-center mb-2">
              <span className="font-medium text-gray-700">
                1. Monto Total solicitado:<Obligatorio />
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
          </Campo>



          {/* Plazo máximo */}
          <Campo name="plazo_maximo" className={`border rounded-lg p-4 bg-gray-50 ${getError("plazo_maximo") ? "border-red-500" : "border-gray-300"
            }`}>
            <div className="mb-2">
              <span className="font-medium text-gray-700">
                3. Plazo máximo de rendición: (marque 1 opción)<Obligatorio />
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
          </Campo>
        </div>

        {/* Programa de Caja */}
        <Campo name="programa_caja" className={`border rounded-lg p-4 bg-gray-50 ${getError("programa_caja") ? "border-red-500" : "border-gray-300"
          }`}>
          <h3 className="font-bold mb-4 text-center text-gray-700">
            2. Programa de Caja:<Obligatorio />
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
                ${formatCurrency(calculateTotal())}
              </div>
            </div>
            <div className="flex justify-between items-center border-t border-gray-400 pt-2 font-bold mt-2">
              <span className="text-gray-700">Número de Cuotas</span>
              <div className="w-32 h-6 px-2 border border-gray-300 rounded bg-gray-200 flex items-center justify-end text-sm font-normal">
                {countActiveMonths()}
              </div>
            </div>
          </div>
          {getError("programa_caja") && (
            <p className="text-red-500 text-xl mt-2">{getError("programa_caja")}</p>
          )}
          {getError("numero_cuotas") && (
            <p className="text-red-500 text-xl mt-2">{getError("numero_cuotas")}</p>
          )}
        </Campo>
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