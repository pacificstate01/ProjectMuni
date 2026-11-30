import { useOutletContext } from "react-router-dom";
import { useState, useEffect } from "react";
import { useForm } from "../../context/numero_context";
import { FormInput, FormTextarea, FormSelect, FormSection, Campo } from "../../components/forms";
import CampoFecha from "../../components/forms/CampoFecha";
import { BANCOS, BANCOS_ANTIGUOS, esBancoValido } from "../../constants/bancos";
import { formatPhone, sanitizeText, isValidEmail, isValidRut, isValidPhone, PHONE_ERROR, calculateRutVerificationDigit, soloLetras, soloCodigo, soloCuenta, sinEspacios } from "../../utils/formHelpers";
import { Obligatorio } from "../../components/forms/Obligatorio";

// The first three rows of the board are always these cargos; their cargo is shown, not typed
const CARGOS_FIJOS = ["Presidente", "Tesorero", "Secretario"];
const FILA_VACIA = { cargo: "", nombre: "", cedula: "", telefono: "" };

/**
 * Puts the saved board rows in shape: the first three are Presidente, Tesorero
 * and Secretario (taking the row saved with that cargo, else one saved with no
 * cargo, else an empty one) and the rest follow. Older drafts saved only the
 * Presidente, or rows with an empty cargo that couldn't be typed in.
 */
const normalizarDirectiva = (filas) => {
  const restantes = (Array.isArray(filas) ? filas : []).map((f) => ({ ...FILA_VACIA, ...f }));
  const tomar = (condicion) => {
    const i = restantes.findIndex(condicion);
    return i === -1 ? null : restantes.splice(i, 1)[0];
  };
  const fijas = CARGOS_FIJOS.map((cargo) => {
    const fila = tomar((f) => f.cargo.trim().toLowerCase() === cargo.toLowerCase())
      || tomar((f) => !f.cargo.trim())
      || { ...FILA_VACIA };
    return { ...fila, cargo };
  });
  return [...fijas, ...restantes];
};

const Formulario2A1 = () => {
  const { updateStepFormData, getFormData } = useForm();

  // Get concursoId from outlet context
  const { concursoId } = useOutletContext();

  const [isOpen, setIsOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const existingData = getFormData('form2A').paso1;


  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    institucion: "",
    numero_decreto: "",
    entidad_decreto: "",
    entidad_decreto_otro: "",
    fecha_decreto: "",
    rut_body: "",
    rut_dv: "",
    rut: "",
    domicilio: "",
    telefono: "",
    correo: "",
    correo_confirmacion: "",
    banco: "",
    banco_otro: "",
    tipo_cuenta: "",
    numero_cuenta: "",
    objetivos: "",
    certificado_numero: "",
    certificado_fecha: "",
    certificado_institucion: "",
    ...existingData.formData,
    directiva: normalizarDirectiva(existingData.formData?.directiva),
  });

  // Keep the shared form data (what gets saved) in sync with the normalized board
  useEffect(() => {
    if (JSON.stringify(existingData.formData?.directiva) !== JSON.stringify(localFormData.directiva)) {
      updateStepFormData('form2A', 'paso1', 'directiva', localFormData.directiva);
    }
    // Only once, with the data the form opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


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

  const handleRutChange = (value) => {
    // Strip everything except digits
    let clean = value.replace(/[^0-9]/g, '');
    if (clean.length > 8) clean = clean.slice(0, 8);

    // Format body with dots
    let formattedBody = '';
    const reversed = clean.split('').reverse();
    reversed.forEach((char, i) => {
      if (i > 0 && i % 3 === 0) formattedBody = '.' + formattedBody;
      formattedBody = char + formattedBody;
    });

    // Auto-calculate verification digit
    const dv = clean.length >= 7 ? calculateRutVerificationDigit(clean) : '';
    const fullRut = dv ? `${formattedBody}-${dv}` : formattedBody;

    const updatedData = { ...localFormData, rut_body: formattedBody, rut_dv: dv, rut: fullRut };
    setLocalFormData(updatedData);
    updateStepFormData('form2A', 'paso1', 'rut_body', formattedBody);
    updateStepFormData('form2A', 'paso1', 'rut_dv', dv);
    updateStepFormData('form2A', 'paso1', 'rut', fullRut);
    if (errors.rut) setErrors(prev => ({ ...prev, rut: '' }));
  };

  const handlePhoneChange = (value) => {
    const formatted = formatPhone(value);
    const updatedData = { ...localFormData, telefono: formatted };
    setLocalFormData(updatedData);
    updateStepFormData('form2A', 'paso1', 'telefono', formatted);
    if (errors.telefono) setErrors(prev => ({ ...prev, telefono: '' }));
  };

  // Characters each field accepts while typing; the other text fields go through sanitizeText
  const FILTROS = {
    numero_decreto: soloCodigo,
    certificado_numero: soloCodigo,
    entidad_decreto_otro: soloLetras,
    numero_cuenta: soloCuenta,
    correo: sinEspacios,
    correo_confirmacion: sinEspacios,
  };

  const handleInputChange = (field, value) => {
    // Dates and selects are stored as they come
    const sanitizedValue = (field === 'fecha_decreto' || field === 'certificado_fecha' || field === 'tipo_cuenta' || field === 'banco')
      ? value
      : (FILTROS[field] || sanitizeText)(value);

    setLocalFormData(prev => ({
      ...prev,
      [field]: sanitizedValue
    }));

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

    if (field === 'cedula') {
      let clean = value.replace(/[^0-9]/g, '');
      if (clean.length > 8) clean = clean.slice(0, 8);
      
      let formattedBody = '';
      const reversed = clean.split('').reverse();
      reversed.forEach((char, i) => {
        if (i > 0 && i % 3 === 0) formattedBody = '.' + formattedBody;
        formattedBody = char + formattedBody;
      });

      const dv = clean.length >= 7 ? calculateRutVerificationDigit(clean) : '';
      const fullRut = dv ? `${formattedBody}-${dv}` : formattedBody;
      
      newDirectiva[index].cedula_body = formattedBody;
      newDirectiva[index].cedula_dv = dv;
      newDirectiva[index].cedula = fullRut;
    } else if (field === 'telefono') {
      newDirectiva[index][field] = formatPhone(value);
    } else if (field === 'cargo' || field === 'nombre') {
      newDirectiva[index][field] = soloLetras(value);
    } else {
      newDirectiva[index][field] = sanitizeText(value);
    }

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
      'institucion', 'numero_decreto', 'entidad_decreto', 'fecha_decreto', 'rut',
      'domicilio', 'telefono', 'correo', 'correo_confirmacion', 'banco', 'tipo_cuenta',
      'numero_cuenta', 'objetivos', 'certificado_numero', 'certificado_fecha',
      'certificado_institucion'
    ];

    requiredFields.forEach(field => {
      if (!localFormData[field]?.toString().trim()) {
        newErrors[field] = `Campo requerido`;
      }
    });

    // Entidad decreto "Otro" validation
    if (localFormData.entidad_decreto === 'Otro' && !localFormData.entidad_decreto_otro?.trim()) {
      newErrors.entidad_decreto_otro = "Indique la entidad";
    }

    // Email validation
    if (localFormData.correo && !isValidEmail(localFormData.correo)) {
      newErrors.correo = "Ingrese un correo electrónico válido";
    }

    // Email confirmation must match
    if (localFormData.correo && localFormData.correo_confirmacion &&
      localFormData.correo !== localFormData.correo_confirmacion) {
      newErrors.correo_confirmacion = "Los correos electrónicos no coinciden";
    }

    // RUT validation 
    if (localFormData.rut && !isValidRut(localFormData.rut)) {
      newErrors.rut = "Formato de RUT inválido (ej: 12.345.678-9)";
    }

    // Phone validation
    if (localFormData.telefono && !isValidPhone(localFormData.telefono)) {
      newErrors.telefono = PHONE_ERROR;
    }

    // Only the banks supervised by the CMF (a value saved before the list changed must be replaced)
    if (localFormData.banco && !esBancoValido(localFormData.banco)) {
      newErrors.banco = "Seleccione un banco de la lista (bancos fiscalizados por la CMF)";
    }

    // Certificate date: cannot be older than 6 months (180 days)
    if (localFormData.certificado_fecha) {
      const certDate = new Date(localFormData.certificado_fecha);
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setDate(sixMonthsAgo.getDate() - 180);
      if (certDate < sixMonthsAgo) {
        newErrors.certificado_fecha = "El certificado no puede tener más de 6 meses de antigüedad (180 días corridos)";
      }
    }

    // Directiva validation — first 3 mandatory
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
      } else if (!isValidPhone(row.telefono)) {
        newErrors[`directiva_${index}_telefono`] = PHONE_ERROR;
      }
    });

    setErrors(newErrors);
    const isValid = Object.keys(newErrors).length === 0;
    return isValid;
  };

  // Helper to get error message
  const getError = (field) => errors[field];

  return (
    <FormSection title="I. IDENTIFICACIÓN DE LA INSTITUCIÓN:">
      <div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormInput
            label="1. Nombre de la Institución:"
            name="institucion"
            value={localFormData.institucion}
            onChange={(e) => handleInputChange("institucion", e.target.value)}
            placeholder="Ej: Club Deportivo Los Andes"
            error={getError("institucion")}
            required
          />
          <FormInput
            label="2. Número del Decreto o Resolución que otorga la Personalidad Jurídica:"
            name="numero_decreto"
            value={localFormData.numero_decreto}
            onChange={(e) => handleInputChange("numero_decreto", e.target.value)}
            placeholder="Ej: 12345"
            maxLength={50}
            error={getError("numero_decreto")}
            required
          />
        </div>

        {/* Entidad que otorga el decreto */}
        <Campo name="entidad_decreto" className="space-y-2 mt-4">
          <label className="block text-sm font-medium text-gray-700">
            2.1 Entidad que otorga el decreto:<Obligatorio />
          </label>
          <div className="flex flex-wrap gap-4">
            {["Registro Civil", "IND", "Conadi", "Otro"].map((opt) => (
              <label key={opt} className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="entidad_decreto"
                  checked={localFormData.entidad_decreto === opt}
                  onChange={() => {
                    handleInputChange("entidad_decreto", opt);
                    if (opt !== "Otro") handleInputChange("entidad_decreto_otro", "");
                  }}
                  className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">{opt === "Otro" ? "Otro (indique)" : opt}</span>
              </label>
            ))}
          </div>
          {localFormData.entidad_decreto === "Otro" && (
            <input
              type="text"
              value={localFormData.entidad_decreto_otro}
              onChange={(e) => handleInputChange("entidad_decreto_otro", e.target.value)}
              placeholder="Indique la entidad..."
              maxLength={150}
              className={`mt-2 w-full max-w-sm px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("entidad_decreto_otro") ? "border-red-500" : "border-gray-300"
                }`}
              style={{ color: "#000" }}
            />
          )}
          {getError("entidad_decreto") && (
            <p className="text-red-500 text-xs mt-1">{getError("entidad_decreto")}</p>
          )}
          {getError("entidad_decreto_otro") && (
            <p className="text-red-500 text-xs mt-1">{getError("entidad_decreto_otro")}</p>
          )}
        </Campo>

        <Campo name="fecha_decreto" className="mt-4 space-y-2">
          <label className="block text-sm font-medium text-gray-700">2.2 Fecha del Decreto o Resolución:<Obligatorio /></label>
          <CampoFecha
            name="fecha_decreto"
            value={localFormData.fecha_decreto}
            onChange={(value) => handleInputChange("fecha_decreto", value)}
            error={Boolean(getError("fecha_decreto"))}
            ariaLabel="Fecha del decreto o resolución"
          />
          {getError("fecha_decreto") && <p className="text-red-500 text-xs mt-1">{getError("fecha_decreto")}</p>}
        </Campo>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          {/* RUT with auto-verification digit */}
          <Campo name="rut" className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">3. RUT<Obligatorio /></label>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={localFormData.rut_body || (localFormData.rut || "").split("-")[0]}
                onChange={(e) => handleRutChange(e.target.value)}
                placeholder="12.345.678"
                maxLength={10}
                className={`flex-1 px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("rut") ? "border-red-500" : "border-gray-300"
                  }`}
                style={{ color: "#000" }}
              />
              <span className="text-lg font-bold text-gray-500">-</span>
              <input
                type="text"
                value={localFormData.rut_dv || (localFormData.rut || "").split("-")[1] || ""}
                readOnly
                className="w-12 px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-center font-bold"
                style={{ color: "#000" }}
                placeholder="DV"
              />
            </div>
            {getError("rut") && (
              <p className="text-red-500 text-xs mt-1">{getError("rut")}</p>
            )}
            <p className="text-xs text-gray-500">El dígito verificador se calcula automáticamente</p>
          </Campo>
          <FormInput
            label="4. Domicilio"
            name="domicilio"
            value={localFormData.domicilio}
            onChange={(e) => handleInputChange("domicilio", e.target.value)}
            placeholder="Ej: Av. Comandante San Martín 0145"
            error={getError("domicilio")}
            required
          />
          <FormInput
            label="6. Teléfono"
            name="telefono"
            value={formatPhone(localFormData.telefono || "")}
            onChange={(e) => handlePhoneChange(e.target.value)}
            placeholder="+56 9 1234 5678"
            maxLength={16}
            error={getError("telefono")}
            required
          />
          <FormInput
            label="7. Correo Electrónico"
            name="correo"
            type="email"
            value={localFormData.correo}
            onChange={(e) => handleInputChange("correo", e.target.value)}
            placeholder="ejemplo@institucion.cl"
            error={getError("correo")}
            required
          />
          <FormInput
            label="7.1 Confirmar Correo Electrónico"
            name="correo_confirmacion"
            type="email"
            value={localFormData.correo_confirmacion}
            onChange={(e) => handleInputChange("correo_confirmacion", e.target.value)}
            placeholder="Reingrese su correo electrónico"
            error={getError("correo_confirmacion")}
            required
          />
          <div className="md:col-span-3 bg-amber-50 border border-amber-300 rounded-lg p-3">
            <p className="text-amber-800 text-sm font-medium">
              ⚠️ Información importante: Recibirá su comprobante de postulación al correo electrónico ingresado. Asegúrese de que sea correcto.
            </p>
          </div>

          <Campo name="banco" className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              8. Cuenta Institución<Obligatorio />
            </label>
            <div className="space-y-2">
              <div className="max-w-sm">
                <select
                  value={localFormData.banco}
                  onChange={(e) => {
                    handleInputChange("banco", e.target.value);
                    // A free-text bank from the old "Otro" option no longer applies
                    handleInputChange("banco_otro", "");
                  }}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("banco") ? "border-red-500" : "border-gray-300"
                    }`}
                  style={{ color: "#000" }}
                >
                  <option value="" disabled>Seleccione el banco</option>
                  {BANCOS.map((b) => (
                    <option key={b.codigo} value={b.codigo}>{b.nombre}</option>
                  ))}
                  {/* A value saved before the list was limited to the CMF banks: shown, not selectable */}
                  {BANCOS_ANTIGUOS[localFormData.banco] && (
                    <option value={localFormData.banco} disabled>
                      {BANCOS_ANTIGUOS[localFormData.banco]}
                      {localFormData.banco === "OT" && localFormData.banco_otro ? `: ${localFormData.banco_otro}` : ""}
                    </option>
                  )}
                </select>
                {getError("banco") && (
                  <p className="text-red-500 text-xs mt-1">{getError("banco")}</p>
                )}
                <p className="text-xs text-gray-500 mt-1">Bancos fiscalizados por la CMF.</p>
              </div>
            </div>
          </Campo>

          <Campo name="tipo_cuenta" className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              8.1 Tipo de cuenta<Obligatorio />
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full px-3 py-2 text-left border rounded-md outline-none focus:outline-none focus:border-gray-300 hover:border-gray-300 flex items-center justify-between ${getError("tipo_cuenta") ? "border-red-500" : "border-gray-300"
                  }`}
              >
                <span className={`${!localFormData.tipo_cuenta ? "text-gray-500" : "text-black"}`}>
                  {localFormData.tipo_cuenta || "Tipo de cuenta"}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? "rotate-180" : ""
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
                        className={`w-4 h-4 border-2 rounded-full flex items-center justify-center mr-3 ${localFormData.tipo_cuenta === option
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
          </Campo>

          <FormInput
            label="8.2 Número de cuenta"
            name="numero_cuenta"
            value={localFormData.numero_cuenta}
            onChange={(e) => handleInputChange("numero_cuenta", e.target.value)}
            placeholder="Solo números (y guiones, si los tiene)"
            maxLength={30}
            inputMode="numeric"
            error={getError("numero_cuenta")}
            required
          />
        </div>

        <FormTextarea
          label="9. Objetivos estatutarios de la Organización postulante, que se relacionen con los objetivos del proyecto:"
          name="objetivos"
          value={localFormData.objetivos}
          onChange={(e) => handleInputChange("objetivos", e.target.value)}
          error={getError("objetivos")}
          required
        />

        <Campo name="directiva" className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">
            10. Miembros de la Directiva:<Obligatorio />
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
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700 w-1/4 min-w-[220px]">
                    Cédula de Identidad
                  </th>
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700 w-48">
                    Teléfono
                  </th>
                  <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700 w-20">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {localFormData.directiva.map((row, index) => (
                  <tr key={index} className={index < 3 ? "bg-blue-50/30" : ""}>
                    <td className="border border-gray-300 p-0">
                      {index < 3 ? (
                        <div className="px-3 py-2 text-gray-700 font-medium bg-gray-50">
                          {row.cargo}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={row.cargo}
                          onChange={(e) => updateRow(index, "cargo", e.target.value)}
                          maxLength={100}
                          className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${(getError(`directiva_${index}_cargo`)) ? "bg-red-50" : ""
                            }`}
                          placeholder="Ingrese cargo"
                          style={{ color: "#000" }}
                        />
                      )}
                    </td>
                    <td className="border border-gray-300 p-0">
                      <input
                        type="text"
                        value={row.nombre}
                        onChange={(e) => updateRow(index, "nombre", e.target.value)}
                        maxLength={150}
                        className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${(getError(`directiva_${index}_nombre`)) ? "bg-red-50" : ""
                          }`}
                        style={{ color: "#000" }}
                      />
                    </td>
                    <td className="border border-gray-300 p-0">
                      <div className={`flex items-center gap-1 w-full px-2 py-1 ${(getError(`directiva_${index}_cedula`)) ? "bg-red-50" : ""}`}>
                        <input
                          type="text"
                          value={row.cedula_body ?? (row.cedula ? row.cedula.split('-')[0] : "")}
                          onChange={(e) => updateRow(index, "cedula", e.target.value)}
                          className={`w-full focus:outline-none bg-transparent ${index < 3 ? "bg-blue-50/30" : ""}`}
                          placeholder="12.345.678"
                          maxLength={10}
                          style={{ color: "#000" }}
                        />
                        <span className="font-bold text-gray-500">-</span>
                        <input
                          type="text"
                          value={row.cedula_dv ?? (row.cedula ? row.cedula.split('-')[1] || "" : "")}
                          readOnly
                          className="w-12 focus:outline-none bg-gray-100 text-center font-bold text-sm rounded-md py-1"
                          style={{ color: "#000" }}
                        />
                      </div>
                    </td>
                    <td className="border border-gray-300 p-0">
                      <input
                        type="text"
                        value={formatPhone(row.telefono || "")}
                        onChange={(e) => updateRow(index, "telefono", e.target.value)}
                        placeholder="+56 9 1234 5678"
                        maxLength={16}
                        className={`w-full px-3 py-2 border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 ${(getError(`directiva_${index}_telefono`)) ? "bg-red-50" : ""
                          }`}
                        style={{ color: "#000" }}
                      />
                    </td>
                    <td className="border border-gray-300 p-2 text-center">
                      {index >= 3 && (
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
        </Campo>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            11. Indicar N° de folio del certificado de vigencia:<Obligatorio />
          </label>
          <p className="text-xs text-gray-500 italic mb-2">El certificado no puede tener más de 6 meses de antigüedad (180 días corridos)</p>
          <div className="grid grid-cols-3 flex-row gap-4">
            <Campo name="certificado_numero">
              <input
                type="text"
                value={localFormData.certificado_numero}
                onChange={(e) => handleInputChange("certificado_numero", e.target.value)}
                placeholder="Ej: 00123456"
                maxLength={50}
                className={`placeholder-gray-400 w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("certificado_numero") ? "border-red-500" : "border-gray-300"
                  }`}
                style={{ color: "#000" }}
              />
              {getError("certificado_numero") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificado_numero")}</p>
              )}
            </Campo>
            <Campo name="certificado_fecha">
              <CampoFecha
                name="certificado_fecha"
                value={localFormData.certificado_fecha}
                onChange={(value) => handleInputChange("certificado_fecha", value)}
                error={Boolean(getError("certificado_fecha"))}
                ariaLabel="Fecha del certificado"
                inputClassName="px-3 py-2 border rounded-md text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {getError("certificado_fecha") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificado_fecha")}</p>
              )}
            </Campo>
            <Campo name="certificado_institucion">
              <input
                type="text"
                value={localFormData.certificado_institucion}
                onChange={(e) => handleInputChange("certificado_institucion", e.target.value)}
                placeholder="Ej: Registro Civil"
                className={`placeholder-gray-400 w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${getError("certificado_institucion") ? "border-red-500" : "border-gray-300"
                  }`}
                style={{ color: "#000" }}
              />
              {getError("certificado_institucion") && (
                <p className="text-red-500 text-xs mt-1">{getError("certificado_institucion")}</p>
              )}
            </Campo>
          </div>
        </div>
      </div>
    </FormSection>
  );
};

export default Formulario2A1;