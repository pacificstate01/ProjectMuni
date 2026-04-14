import { useNavigate, useOutletContext } from "react-router-dom";
import styles from "../../css/login.module.css";
import { useState, useEffect } from "react";
import { useForm } from "../../context/numero_context";

const Formulario2A1 = () => {
  const navigate = useNavigate();
  const { updateStepFormData, getFormData } = useForm();
  
  // Get concursoId from outlet context
  const { concursoId } = useOutletContext();
  
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const [errors, setErrors] = useState({});
  const existingData = getFormData('form2A').paso1;
  

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    institucion: "",
    numero_decreto: "",
    fecha_decreto: "",
    rut: "",
    domicilio: "",
    telefono: "",
    correo: "",
    banco: "",
    tipo_cuenta: "",
    numero_cuenta: "",
    objetivos: "",
    certificado_numero: "",
    certificado_fecha: "",
    certificado_institucion: "",
    directiva: [
      { cargo: "", nombre: "", cedula: "", telefono: "" }
    ],
    ...existingData.formData
  });

 
  useEffect(() => {
    if (concursoId) {
      console.log("Concurso ID in Formulario2A1:", concursoId);
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));
      
      updateStepFormData('form2A', 'paso1', 'concurso_id', concursoId);
    }
  }, [concursoId]);

 
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso1') {
        const isValid = validateForm();
        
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
  }, [localFormData, errors]);

  // Bug 4.1 fix: Add input sanitization to prevent XSS
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_@]/g, '');
  };

  // Format RUT as user types: 12.345.678-9
  const formatRut = (value) => {
    // Remove everything except digits and kK
    let clean = value.replace(/[^0-9kK]/g, '').toUpperCase();
    // Limit to 9 chars max (8 digits + 1 verifier)
    if (clean.length > 9) clean = clean.slice(0, 9);
    
    if (clean.length <= 1) return clean;
    
    // Split body and verifier
    const verifier = clean.slice(-1);
    const body = clean.slice(0, -1);
    
    // Add dots to body
    let formatted = '';
    const reversed = body.split('').reverse();
    reversed.forEach((char, i) => {
      if (i > 0 && i % 3 === 0) formatted = '.' + formatted;
      formatted = char + formatted;
    });
    
    return `${formatted}-${verifier}`;
  };

  const handleRutChange = (value) => {
    const formatted = formatRut(value);
    const updatedData = { ...localFormData, rut: formatted };
    setLocalFormData(updatedData);
    updateStepFormData('form2A', 'paso1', 'rut', formatted);
    if (errors.rut) setErrors(prev => ({ ...prev, rut: '' }));
  };

  // Format Phone as user types: +56 9 1234 5678
  const formatPhone = (value) => {
    let numbers = value.replace(/[^0-9]/g, '');
    
    // Auto-prepend 56 if user starts typing 9 (standard mobile prefix)
    if (numbers.length === 1 && numbers[0] === '9') {
      numbers = '569';
    }
    
    if (numbers.length > 11) numbers = numbers.slice(0, 11);
    if (numbers.length === 0) return '';

    if (numbers.length <= 2) {
      return '+' + numbers;
    } else if (numbers.length <= 3) {
      return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2);
    } else if (numbers.length <= 7) {
      return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2, 3) + ' ' + numbers.slice(3);
    } else {
      return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2, 3) + ' ' + numbers.slice(3, 7) + ' ' + numbers.slice(7);
    }
  };

  const handlePhoneChange = (value) => {
    const formatted = formatPhone(value);
    const updatedData = { ...localFormData, telefono: formatted };
    setLocalFormData(updatedData);
    updateStepFormData('form2A', 'paso1', 'telefono', formatted);
    if (errors.telefono) setErrors(prev => ({ ...prev, telefono: '' }));
  };

  const handleInputChange = (field, value) => {
    // Sanitize text fields (skip dates, selects, and rut)
    const sanitizedValue = (field === 'fecha_decreto' || field === 'certificado_fecha' || field === 'tipo_cuenta' || field === 'banco')
      ? value
      : validateText(value);
    
    const updatedData = {
      ...localFormData,
      [field]: sanitizedValue
    };
    
    setLocalFormData(updatedData);
    updateStepFormData('form2A', 'paso1', field, sanitizedValue);
    
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ""
      }));
    }
  };


  const addRow = () => {
    const newDirectiva = [...localFormData.directiva, { cargo: "", nombre: "", cedula: "", telefono: "" }];
    
    const updatedData = {
      ...localFormData,
      directiva: newDirectiva
    };
    
    setLocalFormData(updatedData);
    
    
    updateStepFormData('form2A', 'paso1', 'directiva', newDirectiva);
  };

  const removeRow = (index) => {
    if (localFormData.directiva.length > 1) {
      const newDirectiva = localFormData.directiva.filter((_, i) => i !== index);
      
      const updatedData = {
        ...localFormData,
        directiva: newDirectiva
      };
      
      setLocalFormData(updatedData);
      
      
      updateStepFormData('form2A', 'paso1', 'directiva', newDirectiva);
    }
  };

  const updateRow = (index, field, value) => {
    const newDirectiva = [...localFormData.directiva];
    
    let processedValue = value;
    if (field === 'cedula') {
      processedValue = formatRut(value);
    } else if (field === 'telefono') {
      processedValue = formatPhone(value);
    } else {
      processedValue = validateText(value);
    }
    
    newDirectiva[index][field] = processedValue;
    
    const updatedData = {
      ...localFormData,
      directiva: newDirectiva
    };
    
    setLocalFormData(updatedData);

    
    updateStepFormData('form2A', 'paso1', 'directiva', newDirectiva);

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
    
    
    const updatedData = {
      ...localFormData,
      tipo_cuenta: option
    };
    
    setLocalFormData(updatedData);
    
    
    updateStepFormData('form2A', 'paso1', 'tipo_cuenta', option);
    
    setIsOpen(false);
    
    if (errors.tipo_cuenta) {
      setErrors(prev => ({ ...prev, tipo_cuenta: "" }));
    }
  };

 
  const validateForm = () => {
    const newErrors = {};

    
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }

    
    const requiredFields = [
      'institucion', 'numero_decreto', 'fecha_decreto', 'rut', 
      'domicilio', 'telefono', 'correo', 'banco', 'tipo_cuenta',
      'numero_cuenta', 'objetivos', 'certificado_numero', 'certificado_fecha', 
      'certificado_institucion'
    ];

    requiredFields.forEach(field => {
      if (!localFormData[field]?.toString().trim()) {
        newErrors[field] = `Campo requerido`;
      }
    });

    // Email validation
    if (localFormData.correo && !/\S+@\S+\.\S+/.test(localFormData.correo)) {
      newErrors.correo = "Ingrese un correo electrónico válido";
    }

    // RUT validation 
    if (localFormData.rut && !/^\d{1,2}\.\d{3}\.\d{3}-[0-9kK]$/.test(localFormData.rut)) {
      newErrors.rut = "Formato de RUT inválido (ej: 12.345.678-9)";
    }

    // Phone validation
    if (localFormData.telefono && !/^\+?[\d\s-]{9,}$/.test(localFormData.telefono)) {
      newErrors.telefono = "Ingrese un número de teléfono válido";
    }

    // Directiva validation
    // Bug 4.2 fix: Directiva validation with indexed error keys
    localFormData.directiva.forEach((row, index) => {
      if (!row.cargo.trim()) {
        newErrors[`directiva_${index}_cargo`] = "El cargo es obligatorio";
      }
      if (!row.nombre.trim()) {
        newErrors[`directiva_${index}_nombre`] = "El nombre es obligatorio";
      }
      if (!row.cedula.trim()) {
        newErrors[`directiva_${index}_cedula`] = "La cédula es obligatoria";
      }
      if (!row.telefono.trim()) {
        newErrors[`directiva_${index}_telefono`] = "El teléfono es obligatorio";
      }
    });

    setErrors(newErrors);
    
    const isValid = Object.keys(newErrors).length === 0;
    return isValid;
  };

  // Helper to get error message
  const getError = (field) => errors[field];

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg">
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
              value={localFormData.institucion}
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
              2. Número del Decreto o Resolución que otorga la Personalidad Jurídica: *
            </label>
            <input
              type="text"
              value={localFormData.numero_decreto}
              onChange={(e) => handleInputChange("numero_decreto", e.target.value)}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("numero_decreto") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("numero_decreto") && (
              <p className="text-red-500 text-xs mt-1">{getError("numero_decreto")}</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            2.1 Fecha del Decreto o Resolución que otorga la Personalidad Jurídica: *
          </label>
          <input
            type="date"
            value={localFormData.fecha_decreto}
            onChange={(e) => handleInputChange("fecha_decreto", e.target.value)}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              getError("fecha_decreto") ? "border-red-500" : "border-gray-300"
            }`}
            style={{ color: "#000" }}
          />
          {getError("fecha_decreto") && (
            <p className="text-red-500 text-xs mt-1">{getError("fecha_decreto")}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              3. RUT *
            </label>
            <input
              type="text"
              value={localFormData.rut}
              onChange={(e) => handleRutChange(e.target.value)}
              placeholder="12.345.678-9"
              maxLength={12}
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
              value={localFormData.domicilio}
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
              value={localFormData.telefono}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="+56 9 1234 5678"
              maxLength={16} // +56 9 1234 5678 -> 15 chars + extra safety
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
              value={localFormData.correo}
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
                  value={localFormData.banco}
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
                  getError("tipo_cuenta") ? "border-red-500" : "border-gray-300"
                }`}
              >
                <span className={`${!localFormData.tipo_cuenta ? "text-gray-500" : "text-black"}`}>
                  {localFormData.tipo_cuenta || "Tipo de cuenta"}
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
                          localFormData.tipo_cuenta === option
                            ? "border-blue-600 bg-blue-600"
                            : "border-gray-300"
                        }`}
                      >
                        {localFormData.tipo_cuenta === option && (
                          <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                        )}
                      </div>
                      <span className="text-sm text-gray-700">{option}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {getError("tipo_cuenta") && (
              <p className="text-red-500 text-xs mt-1">{getError("tipo_cuenta")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              8.2 Número de cuenta *
            </label>
            <input
              type="text"
              value={localFormData.numero_cuenta}
              onChange={(e) => handleInputChange("numero_cuenta", e.target.value)}
              placeholder="Número de cuenta bancaria"
              maxLength={20}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("numero_cuenta") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("numero_cuenta") && (
              <p className="text-red-500 text-xs mt-1">{getError("numero_cuenta")}</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block mb-2 text-sm font-medium text-gray-900">
            9. Objetivos estatutarios de la Organización postulante, que se
            relacionen con los objetivos del proyecto: *
          </label>
          <textarea
            value={localFormData.objetivos}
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

          {localFormData.directiva.some((_, i) => 
            getError(`directiva_${i}_cargo`) || getError(`directiva_${i}_nombre`) || getError(`directiva_${i}_cedula`) || getError(`directiva_${i}_telefono`)
          ) && (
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
                {localFormData.directiva.map((row, index) => (
                  <tr key={index}>
                    <td className="border border-gray-300 p-0">
                      <input
                        type="text"
                        value={row.cargo}
                        onChange={(e) => updateRow(index, "cargo", e.target.value)}
                        className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          (getError(`directiva_${index}_cargo`)) ? "bg-red-50" : ""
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
                          (getError(`directiva_${index}_nombre`)) ? "bg-red-50" : ""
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
                          (getError(`directiva_${index}_cedula`)) ? "bg-red-50" : ""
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
                          (getError(`directiva_${index}_telefono`)) ? "bg-red-50" : ""
                        }`}
                        style={{ color: "#000" }}
                      />
                    </td>
                    <td className="border border-gray-300 p-2 text-center">
                      {localFormData.directiva.length > 1 && (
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
                value={localFormData.certificado_numero}
                onChange={(e) => handleInputChange("certificado_numero", e.target.value)}
                placeholder="Número"
                className={`placeholder-gray-400 w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  getError("certificado_numero") ? "border-red-500" : "border-gray-300"
                }`}
                style={{ color: "#000" }}
              />
              {getError("certificado_numero") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificado_numero")}</p>
              )}
            </div>
            <div>
              <input
                type="date"
                value={localFormData.certificado_fecha}
                onChange={(e) => handleInputChange("certificado_fecha", e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  getError("certificado_fecha") ? "border-red-500" : "border-gray-300"
                }`}
                style={{ color: "#000" }}
              />
              {getError("certificado_fecha") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificado_fecha")}</p>
              )}
            </div>
            <div>
              <input
                type="text"
                value={localFormData.certificado_institucion}
                onChange={(e) => handleInputChange("certificado_institucion", e.target.value)}
                placeholder="Institución"
                className={`placeholder-gray-400 w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  getError("certificado_institucion") ? "border-red-500" : "border-gray-300"
                }`}
                style={{ color: "#000" }}
              />
              {getError("certificado_institucion") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificado_institucion")}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Formulario2A1;