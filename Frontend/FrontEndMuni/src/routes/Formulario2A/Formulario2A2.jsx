import { useNavigate, useOutletContext } from "react-router-dom";
import styles from "../../css/login.module.css";
import { useState, useEffect } from "react";
import { useForm } from '../../context/numero_context';

const Formulario2A2 = () => {
  const navigate = useNavigate();
  
  // Get concursoId from outlet context
  const { concursoId } = useOutletContext();
  
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const [errors, setErrors] = useState({});
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  
  const existingData = getFormData('form2A').paso2;
  
  // Add concurso_id to local form data
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId, // Add concurso_id
    nombre: "", 
    rut: "", 
    domicilio: "", 
    comuna: "", 
    telefono: "", 
    correo: "",
    ...existingData.formData
  });

  const [file, setFile] = useState(existingData.files?.documento_representacion || null);
  const [fileName, setFileName] = useState(""); 

  // Update localFormData when concursoId changes
  useEffect(() => {
    if (concursoId) {
      console.log("Concurso ID in Formulario2A2:", concursoId);
      setLocalFormData(prev => ({
        ...prev,
        concurso_id: concursoId
      }));
      // Also update in context
      updateStepFormData('form2A', 'paso2', 'concurso_id', concursoId);
    }
  }, [concursoId]);
  
  useEffect(() => {
    if (existingData.files?.documento_representacion) {
      const contextFile = existingData.files.documento_representacion;
      setFile(contextFile);
      
      setFileName(contextFile.name || "Documento cargado");
    }
  }, [existingData.files?.documento_representacion]);

  const handleOptionSelect = (option) => {
    setSelectedOption(option);
    setIsOpen(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    const updatedData = {
      ...localFormData,
      [name]: value
    };
    
    setLocalFormData(updatedData);
    
    updateStepFormData('form2A','paso2', name, value);

    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ""
      }));
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setFileName(selectedFile.name); 
      updateStepFile('form2A','paso2', 'documento_representacion', selectedFile);
      
      if (errors.file) {
        setErrors(prev => ({
          ...prev,
          file: ""
        }));
      }
    }
  };

  const handleClearFile = () => {
    setFile(null);
    setFileName("");
    updateStepFile('form2A','paso2', 'documento_representacion', null);
    
    const fileInput = document.getElementById('file_input');
    if (fileInput) {
      fileInput.value = '';
    }
  };

  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso2') {
        const isValid = validateForm();
        
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso2',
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
  }, [localFormData, errors, file]);

  const validateForm = () => {
    const newErrors = {};
    
    // Validate concursoId
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    
    // Validate form fields
    if (!localFormData.nombre.trim()) newErrors.nombre = "Nombre requerido";
    if (!localFormData.rut.trim()) newErrors.rut = "RUT requerido";
    if (!localFormData.domicilio.trim()) newErrors.domicilio = "Domicilio requerido";
    if (!localFormData.comuna.trim()) newErrors.comuna = "Comuna requerida";
    if (!localFormData.telefono.trim()) newErrors.telefono = "Teléfono requerido";
    if (!localFormData.correo.trim()) newErrors.correo = "Correo requerido";
    
    // Validate file
    if (!file) {
      newErrors.file = "Documento requerido";
    }
    
    // Email validation
    if (localFormData.correo && !/\S+@\S+\.\S+/.test(localFormData.correo)) {
      newErrors.correo = "Correo electrónico inválido";
    }

    // RUT validation
    if (localFormData.rut && !/^\d{1,2}\.\d{3}\.\d{3}-[0-9kK]$/.test(localFormData.rut)) {
      newErrors.rut = "Formato de RUT inválido (ej: 12.345.678-9)";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const getError = (field) => errors[field];

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md">
      {/* Display concursoId for debugging */}
      <div className="mb-4 p-3 bg-blue-50 rounded-md border border-blue-200">
        <p className="text-sm text-blue-800">
          <strong>Concurso ID:</strong> {concursoId || "No disponible"}
        </p>
      </div>
      
      <h2 className="text-xl font-bold text-blue-800 mb-6 border-b-2 border-blue-200 pb-2">
        II. IDENTIFICACIÓN DEL REPRESENTANTE LEGAL:
      </h2>

      <div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 h-10">
              1. Nombre: *
            </label>
            <input
              type="text"
              name="nombre"
              value={localFormData.nombre}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("nombre") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("nombre") && (
              <p className="text-red-500 text-xs mt-1">{getError("nombre")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 h-10">
              2. RUT: *
            </label>
            <input
              type="text"
              name="rut"
              value={localFormData.rut}
              onChange={handleInputChange}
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
        </div>

        <div className="space-y-2">
          <label
            htmlFor="file_input"
            className="block mb-2 text-sm font-medium text-gray-900"
          >
            3. Indicar documento que acredita representación: *
          </label>
          
          {file && (
            <div className="mb-2 p-3 bg-green-50 border border-green-200 rounded-lg flex justify-between items-center">
              <div>
                <p className="text-green-700 text-sm font-medium">
                  📎 {fileName}
                </p>
                <p className="text-green-600 text-xs">
                  Documento cargado correctamente
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearFile}
                className="text-red-600 hover:text-red-800 text-sm font-medium"
              >
                ✕ Eliminar
              </button>
            </div>
          )}
          
          <input
            className={`block w-full text-sm text-gray-900 border rounded-lg cursor-pointer bg-gray-50 focus:outline-none ${
              getError("file") ? "border-red-500" : "border-gray-300"
            }`}
            id="file_input"
            type="file"
            onChange={handleFileChange}
          />
          <p className="text-gray-500 text-xs mt-1">
            {file ? "Seleccione otro archivo para reemplazar" : "Seleccione un archivo"}
          </p>
          {getError("file") && (
            <p className="text-red-500 text-xs mt-1">{getError("file")}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              4. Domicilio: *
            </label>
            <input
              type="text"
              name="domicilio"
              value={localFormData.domicilio}
              onChange={handleInputChange}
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
              5. Comuna: *
            </label>
            <input
              type="text"
              name="comuna"
              value={localFormData.comuna}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("comuna") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("comuna") && (
              <p className="text-red-500 text-xs mt-1">{getError("comuna")}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              6. Teléfono: *
            </label>
            <input
              type="text"
              name="telefono"
              value={localFormData.telefono}
              onChange={handleInputChange}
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
              7. Correo Electrónico: *
            </label>
            <input
              type="email"
              name="correo"
              value={localFormData.correo}
              onChange={handleInputChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                getError("correo") ? "border-red-500" : "border-gray-300"
              }`}
              style={{ color: "#000" }}
            />
            {getError("correo") && (
              <p className="text-red-500 text-xs mt-1">{getError("correo")}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Formulario2A2;