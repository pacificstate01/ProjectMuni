import { useNavigate } from "react-router-dom";
import styles from "../../css/login.module.css";
import { useState, useEffect } from "react";
import { useForm } from "../../context/numero_context";

const Formulario2A1 = () => {
  const navigate = useNavigate();
  const { setStepData, setStepErrors } = useForm();
  
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    institucion: "",
    numeroDecreto: "",
    fechaDecreto: "",
    rut: "",
    domicilio: "",
    telefono: "",
    correo: "",
    banco: "",
    tipoCuenta: "",
    objetivos: "",
    certificadoNumero: "",
    certificadoFecha: "",
    certificadoInstitucion: "",
    directiva: [
      { cargo: "", nombre: "", cedula: "", telefono: "" }
    ]
  });

  // Listen for validation events from parent
  useEffect(() => {
    const handleValidateStep = (event) => {
      // Only validate if this event is for our step (paso1)
      if (event.detail.step === 'paso1') {
        const isValid = validateForm();
        
        // Send validation result to parent
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso1',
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
  }, [formData, errors]);

  // Update form fields
  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ""
      }));
    }
  };

  // Table row operations
  const addRow = () => {
    setFormData(prev => ({
      ...prev,
      directiva: [...prev.directiva, { cargo: "", nombre: "", cedula: "", telefono: "" }]
    }));
  };

  const removeRow = (index) => {
    if (formData.directiva.length > 1) {
      setFormData(prev => ({
        ...prev,
        directiva: prev.directiva.filter((_, i) => i !== index)
      }));
    }
  };

  const updateRow = (index, field, value) => {
    const newDirectiva = [...formData.directiva];
    newDirectiva[index][field] = value;
    
    setFormData(prev => ({
      ...prev,
      directiva: newDirectiva
    }));

    // Clear row errors
    const errorKey = `directiva_${index}_${field}`;
    if (errors[errorKey]) {
      setErrors(prev => ({
        ...prev,
        [errorKey]: ""
      }));
    }
  };

  const options = ["De ahorro", "Corriente", "A la vista"];

  const handleOptionSelect = (option) => {
    setSelectedOption(option);
    setFormData(prev => ({ ...prev, tipoCuenta: option }));
    setIsOpen(false);
    
    if (errors.tipoCuenta) {
      setErrors(prev => ({ ...prev, tipoCuenta: "" }));
    }
  };

  // Validation functions
  const validateForm = () => {
    const newErrors = {};

    // Required field validation
    const requiredFields = [
      'institucion', 'numeroDecreto', 'fechaDecreto', 'rut', 
      'domicilio', 'telefono', 'correo', 'banco', 'tipoCuenta',
      'objetivos', 'certificadoNumero', 'certificadoFecha', 'certificadoInstitucion'
    ];

    requiredFields.forEach(field => {
      if (!formData[field]?.toString().trim()) {
        newErrors[field] = `Campo requerido`;
      }
    });

    // Email validation
    if (formData.correo && !/\S+@\S+\.\S+/.test(formData.correo)) {
      newErrors.correo = "Ingrese un correo electrónico válido";
    }

    // RUT validation (Chilean format)
    if (formData.rut && !/^\d{1,2}\.\d{3}\.\d{3}-[0-9kK]$/.test(formData.rut)) {
      newErrors.rut = "Formato de RUT inválido (ej: 12.345.678-9)";
    }

    // Phone validation
    if (formData.telefono && !/^\+?[\d\s-]{9,}$/.test(formData.telefono)) {
      newErrors.telefono = "Ingrese un número de teléfono válido";
    }

    // Directiva validation - but we won't show individual row errors
    formData.directiva.forEach((row, index) => {
      if (!row.cargo.trim()) {
        newErrors[`directiva_cargo`] = "Complete todos los cargos en la tabla";
        return; // Only set one error for the entire table
      }
      if (!row.nombre.trim()) {
        newErrors[`directiva_nombre`] = "Complete todos los nombres en la tabla";
        return;
      }
      if (!row.cedula.trim()) {
        newErrors[`directiva_cedula`] = "Complete todas las cédulas en la tabla";
        return;
      }
      if (!row.telefono.trim()) {
        newErrors[`directiva_telefono`] = "Complete todos los teléfonos en la tabla";
        return;
      }
    });

    setErrors(newErrors);
    setStepErrors(newErrors);
    
    const isValid = Object.keys(newErrors).length === 0;
    return isValid;
  };

  // Utility function to get error for a field
  const getError = (field) => errors[field];

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-xl font-bold text-blue-800 mb-6 border-b-2 border-blue-200 pb-2">
        I. IDENTIFICACIÓN DE LA INSTITUCIÓN:
      </h2>

      <div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 h-10">
              1. Nombre de la Institución: *
            </label>
            <input
              type="text"
              value={formData.institucion}
              onChange={(e) => handleInputChange("institucion", e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("institucion") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("institucion") && (
              <p className="text-red-500 text-xs mt-1">{getError("institucion")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 h-10">
              2. Número del Decreto o Resolución que otorga la Personalidad
              Jurídica: *
            </label>
            <input
              type="text"
              value={formData.numeroDecreto}
              onChange={(e) => handleInputChange("numeroDecreto", e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("numeroDecreto") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("numeroDecreto") && (
              <p className="text-red-500 text-xs mt-1">{getError("numeroDecreto")}</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            2.1 Fecha del Decreto o Resolución que otorga la Personalidad
            Jurídica: *
          </label>
          <input
            type="date"
            value={formData.fechaDecreto}
            onChange={(e) => handleInputChange("fechaDecreto", e.target.value)}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              getError("fechaDecreto") ? "border-red-500" : "border-gray-300"
            }`}
            style={{ color: "#000" }}
          />
          {getError("fechaDecreto") && (
            <p className="text-red-500 text-xs mt-1">{getError("fechaDecreto")}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              3. RUT *
            </label>
            <input
              type="text"
              value={formData.rut}
              onChange={(e) => handleInputChange("rut", e.target.value)}
              placeholder="12.345.678-9"
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("rut") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("rut") && (
              <p className="text-red-500 text-xs mt-1">{getError("rut")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              4. Domicilio *
            </label>
            <input
              type="text"
              value={formData.domicilio}
              onChange={(e) => handleInputChange("domicilio", e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("domicilio") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("domicilio") && (
              <p className="text-red-500 text-xs mt-1">{getError("domicilio")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              6. Teléfono *
            </label>
            <input
              type="text"
              value={formData.telefono}
              onChange={(e) => handleInputChange("telefono", e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("telefono") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("telefono") && (
              <p className="text-red-500 text-xs mt-1">{getError("telefono")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              7. Correo Electrónico *
            </label>
            <input
              type="email"
              value={formData.correo}
              onChange={(e) => handleInputChange("correo", e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("correo") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("correo") && (
              <p className="text-red-500 text-xs mt-1">{getError("correo")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              8. Cuenta Institución *
            </label>
            <div className="space-y-2">
              <div className="max-w-sm">
                <select 
                  value={formData.banco}
                  onChange={(e) => handleInputChange("banco", e.target.value)}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    getError("banco") ? "border-red-500" : "border-gray-300"
                  }`}
                  style={{ color: "#000" }}
                >
                  <option value="" disabled>Banco o institución</option>
                  <option value="BE">Banco Estado</option>
                  <option value="BC">Banco de Chile</option>
                  <option value="SA">Banco Santander</option>
                  <option value="BCI">Banco de Créditos e Inversiones (BCI)</option>
                </select>
                {getError("banco") && (
                  <p className="text-red-500 text-xs mt-1">{getError("banco")}</p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              8.1 Tipo de cuenta *
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full px-3 py-2 text-left border rounded-md outline-none focus:outline-none focus:border-gray-300 hover:border-gray-300 flex items-center justify-between ${
                  getError("tipoCuenta") ? "border-red-500" : "border-gray-300"
                }`}
              >
                <span className={`${!formData.tipoCuenta ? "text-gray-500" : "text-black"}`}>
                  {formData.tipoCuenta || "Tipo de cuenta"}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-500 transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {isOpen && (
                <div className="absolute z-10 mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
                  <div className="px-3 py-2 text-sm text-gray-400 border-b border-gray-200 bg-gray-50">
                    Tipo de cuenta
                  </div>
                  {options.map((option) => (
                    <div
                      key={option}
                      onClick={() => handleOptionSelect(option)}
                      className="flex items-center px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                    >
                      <div
                        className={`w-4 h-4 border-2 rounded-full flex items-center justify-center mr-3 ${
                          formData.tipoCuenta === option
                            ? "border-blue-600 bg-blue-600"
                            : "border-gray-300"
                        }`}
                      >
                        {formData.tipoCuenta === option && (
                          <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                        )}
                      </div>
                      <span className="text-sm text-gray-700">{option}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {getError("tipoCuenta") && (
              <p className="text-red-500 text-xs mt-1">{getError("tipoCuenta")}</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block mb-2 text-sm font-medium text-gray-900">
            9. Objetivos estatutarios de la Organización postulante, que se
            relacionen con los objetivos del proyecto: *
          </label>
          <textarea
            value={formData.objetivos}
            onChange={(e) => handleInputChange("objetivos", e.target.value)}
            rows="4"
            className={`block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border focus:ring-blue-500 focus:border-blue-500 ${
              getError("objetivos") ? "border-red-500" : "border-gray-300"
            }`}
            style={{ color: "#000" }}
          ></textarea>
          {getError("objetivos") && (
            <p className="text-red-500 text-xs mt-1">{getError("objetivos")}</p>
          )}
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">
            10. Miembros de la Directiva: *
          </h3>

          {/* Show table-level errors if any */}
          {(getError("directiva_cargo") || getError("directiva_nombre") || getError("directiva_cedula") || getError("directiva_telefono")) && (
            <div className="bg-red-50 border border-red-200 rounded p-2">
              <p className="text-red-600 text-sm font-medium">Complete todos los campos en la tabla de directiva</p>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border border-gray-300">
              <thead>
                <tr className="bg-gray-50">
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                    Cargo
                  </th>
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                    Nombre completo
                  </th>
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                    Cédula de Identidad
                  </th>
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                    Teléfono
                  </th>
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700 w-20">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {formData.directiva.map((row, index) => (
                  <tr key={index}>
                    <td className="border border-gray-300 p-0">
                      <input
                        type="text"
                        value={row.cargo}
                        onChange={(e) => updateRow(index, "cargo", e.target.value)}
                        className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          (getError("directiva_cargo")) ? "bg-red-50" : ""
                        }`}
                        style={{ color: "#000" }}
                      />
                    </td>
                    <td className="border border-gray-300 p-0">
                      <input
                        type="text"
                        value={row.nombre}
                        onChange={(e) => updateRow(index, "nombre", e.target.value)}
                        className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          (getError("directiva_nombre")) ? "bg-red-50" : ""
                        }`}
                        style={{ color: "#000" }}
                      />
                    </td>
                    <td className="border border-gray-300 p-0">
                      <input
                        type="text"
                        value={row.cedula}
                        onChange={(e) => updateRow(index, "cedula", e.target.value)}
                        className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          (getError("directiva_cedula")) ? "bg-red-50" : ""
                        }`}
                        style={{ color: "#000" }}
                      />
                    </td>
                    <td className="border border-gray-300 p-0">
                      <input
                        type="text"
                        value={row.telefono}
                        onChange={(e) => updateRow(index, "telefono", e.target.value)}
                        className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          (getError("directiva_telefono")) ? "bg-red-50" : ""
                        }`}
                        style={{ color: "#000" }}
                      />
                    </td>
                    <td className="border border-gray-300 p-2 text-center">
                      {formData.directiva.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          className="text-red-700 hover:text-white border border-red-700 hover:bg-red-800 focus:ring-4 focus:outline-none focus:ring-red-300 font-medium rounded-lg text-sm px-5 py-2.5 text-center me-2 mb-2"
                        >
                          Eliminar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* REMOVED: Individual row error messages */}

          <button
            type="button"
            onClick={addRow}
            className="text-green-700 hover:text-white border border-green-700 hover:bg-green-800 focus:ring-4 focus:outline-none focus:ring-green-300 font-medium rounded-lg text-sm px-5 py-2.5 text-center me-2 mb-2"
          >
            Agregar Fila
          </button>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            11. Indicar N°, fecha e institución que emite certificado de vigencia: *
          </label>
          <div className="grid grid-cols-3 flex-row gap-4">
            <div>
              <input
                type="text"
                value={formData.certificadoNumero}
                onChange={(e) => handleInputChange("certificadoNumero", e.target.value)}
                placeholder="Número"
                className={`placeholder-gray-400 w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  getError("certificadoNumero") ? "border-red-500" : "border-gray-300"
                }`}
                style={{ color: "#000" }}
              />
              {getError("certificadoNumero") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificadoNumero")}</p>
              )}
            </div>
            <div>
              <input
                type="date"
                value={formData.certificadoFecha}
                onChange={(e) => handleInputChange("certificadoFecha", e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  getError("certificadoFecha") ? "border-red-500" : "border-gray-300"
                }`}
                style={{ color: "#000" }}
              />
              {getError("certificadoFecha") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificadoFecha")}</p>
              )}
            </div>
            <div>
              <input
                type="text"
                value={formData.certificadoInstitucion}
                onChange={(e) => handleInputChange("certificadoInstitucion", e.target.value)}
                placeholder="Institución"
                className={`placeholder-gray-400 w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  getError("certificadoInstitucion") ? "border-red-500" : "border-gray-300"
                }`}
                style={{ color: "#000" }}
              />
              {getError("certificadoInstitucion") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificadoInstitucion")}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Formulario2A1;