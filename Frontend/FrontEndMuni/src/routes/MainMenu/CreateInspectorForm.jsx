import React, { useState, useEffect } from "react";
import { adminAPI } from "../../services/api";
import { useNavigate } from "react-router-dom";

const CreateInspectorForm = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    primer_nombre: "",
    primer_apellido: "",
    email: "",
    password: "",
    confirmPassword: "",
    rut: "",
    rut_verificador: "",
    can_create_admins: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const adminUser = JSON.parse(localStorage.getItem('admin_user') || '{}');
  
  // Debug: Log the admin user data
  useEffect(() => {
    console.log("=== ADMIN USER DEBUG ===");
    console.log("Full admin user:", adminUser);
    console.log("is_superuser:", adminUser.is_superuser);
    console.log("can_create_admins:", adminUser.can_create_admins);
    console.log("is_inspector:", adminUser.is_inspector);
  }, []);

  const isSuperAdmin = adminUser?.is_superuser;

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    // RUT validation - only numbers, max 8 digits
    if (name === 'rut') {
      const rutValue = value.replace(/\D/g, '').slice(0, 8);
      setFormData((prev) => ({
        ...prev,
        [name]: rutValue,
      }));
    }
    // DV validation - only 1 character, allow K and numbers
    else if (name === 'rut_verificador') {
      const dvValue = value.replace(/[^0-9kK]/g, '').slice(0, 1).toUpperCase();
      setFormData((prev) => ({
        ...prev,
        [name]: dvValue,
      }));
    }
    else {
      setFormData((prev) => ({
        ...prev,
        [name]: type === "checkbox" ? checked : value,
      }));
    }
    
    if (error) setError("");
    if (successMessage) setSuccessMessage("");
  };

  const onCancel = (e) => {
    navigate(-1);
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const toggleConfirmPasswordVisibility = () => {
    setShowConfirmPassword(!showConfirmPassword);
  };

  const handleSuccess = (message) => {
    setSuccessMessage(message);
    // Reset form on success
    setFormData({
      primer_nombre: "",
      primer_apellido: "",
      email: "",
      password: "",
      confirmPassword: "",
      rut: "",
      rut_verificador: "",
      can_create_admins: false,
    });
    
    // Redirect after delay
    setTimeout(() => {
      navigate('/admin/dashboard');
    }, 2000);
  };

  const validatePassword = (password) => {
    const errors = [];
    
    if (password.length < 8) {
      errors.push("Al menos 8 caracteres");
    }
    if (!/(?=.*[a-z])/.test(password)) {
      errors.push("Al menos una letra minúscula");
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      errors.push("Al menos una letra mayúscula");
    }
    if (!/(?=.*\d)/.test(password)) {
      errors.push("Al menos un número");
    }
    if (!/(?=.*[@$!%*?&])/.test(password)) {
      errors.push("Al menos un carácter especial (@$!%*?&)");
    }
    
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMessage("");

    console.log("Form data before submit:", formData);
    console.log("can_create_admins value:", formData.can_create_admins);

    // Simple validation
    if (formData.password !== formData.confirmPassword) {
      setError("Las contraseñas no coinciden");
      setLoading(false);
      return;
    }

    // Password strength validation
    const passwordErrors = validatePassword(formData.password);
    if (passwordErrors.length > 0) {
      setError(`La contraseña debe contener: ${passwordErrors.join(', ')}`);
      setLoading(false);
      return;
    }

    if (!formData.rut) {
      setError("El RUT es requerido");
      setLoading(false);
      return;
    }

    if (formData.rut.length !== 8) {
      setError("El RUT debe tener exactamente 8 dígitos");
      setLoading(false);
      return;
    }

    if (!formData.rut_verificador) {
      setError("El dígito verificador (DV) es requerido");
      setLoading(false);
      return;
    }

    if (!formData.primer_nombre) {
      setError("El primer nombre es requerido");
      setLoading(false);
      return;
    }

    if (!formData.primer_apellido) {
      setError("El primer apellido es requerido");
      setLoading(false);
      return;
    }

    try {
      // Remove confirmPassword before sending and ensure proper RUT format
      const { confirmPassword, ...inspectorData } = formData;
      
      // Ensure rut_completo is properly formatted for the backend
      inspectorData.rut_completo = `${formData.rut}${formData.rut_verificador}`;

      console.log("Sending inspector data:", inspectorData);
      
      const response = await adminAPI.createInspector(inspectorData);
      console.log("Response:", response);

      // Check if response has data and success message
      if (response.data && response.data.message) {
        handleSuccess(response.data.message);
      } else {
        setError("Respuesta inesperada del servidor");
      }
      
    } catch (err) {
      console.error("Full error:", err);
      console.error("Error response:", err.response);
      
      // Handle different error formats
      if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        // Handle validation errors from serializer
        const errors = err.response.data;
        if (typeof errors === 'object') {
          const errorMessages = Object.values(errors).flat();
          setError(errorMessages.join(', '));
        } else {
          setError("Error al crear inspector");
        }
      } else if (err.message) {
        setError(err.message);
      } else {
        setError("Error al crear inspector");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="../images/cnca-footer.jpg"
                alt="Logo"
                className="h-16 w-auto"
              />
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">
                  Subsecretaría de las Culturas y las Artes
                </h1>
                <p className="text-sm text-gray-600">
                  Ministerio de las Culturas, las Artes y el Patrimonio
                </p>
                <p className="text-sm text-blue-600 font-semibold">
                  Crear Nuevo Inspector
                </p>
                {adminUser && (
                  <p className="text-xs text-gray-500">
                    Conectado como: {adminUser.primer_nombre} {adminUser.primer_apellido}
                    {isSuperAdmin && (
                      <span className="ml-2 bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">
                        👑 Super Admin
                      </span>
                    )}
                    {adminUser.can_create_admins && !isSuperAdmin && (
                      <span className="ml-2 bg-purple-100 text-purple-800 px-2 py-1 rounded-full text-xs">
                        Inspector-Jefe
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h3 className="text-2xl font-bold mb-6 text-center text-gray-800">
            Crear Nuevo Inspector
          </h3>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6">
              <div className="flex items-center">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
                <span>{error}</span>
              </div>
            </div>
          )}

          {successMessage && (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded mb-6">
              <div className="flex items-center">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>{successMessage}</span>
              </div>
              <p className="text-sm mt-1">Redirigiendo al dashboard...</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Nombre y Apellido Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Primer Nombre *
                </label>
                <input
                  type="text"
                  name="primer_nombre"
                  value={formData.primer_nombre}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Juan"
                  required
                  disabled={loading || successMessage}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Primer Apellido *
                </label>
                <input
                  type="text"
                  name="primer_apellido"
                  value={formData.primer_apellido}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Pérez"
                  required
                  disabled={loading || successMessage}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email *
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="inspector@cultura.cl"
                required
                disabled={loading || successMessage}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  RUT * (8 dígitos)
                </label>
                <input
                  type="text"
                  name="rut"
                  value={formData.rut}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="12345678"
                  maxLength="8"
                  required
                  disabled={loading || successMessage}
                />
                <p className="text-xs text-gray-500 mt-1">Solo números, 8 dígitos</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  DV * (1 dígito)
                </label>
                <input
                  type="text"
                  name="rut_verificador"
                  value={formData.rut_verificador}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="K"
                  maxLength="1"
                  required
                  disabled={loading || successMessage}
                />
                <p className="text-xs text-gray-500 mt-1">0-9 o K</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contraseña *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                    placeholder="••••••••"
                    required
                    disabled={loading || successMessage}
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    disabled={loading || successMessage}
                  >
                    {showPassword ? (
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Confirmar Contraseña *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                    placeholder="••••••••"
                    required
                    disabled={loading || successMessage}
                  />
                  <button
                    type="button"
                    onClick={toggleConfirmPasswordVisibility}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    disabled={loading || successMessage}
                  >
                    {showConfirmPassword ? (
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                  <p className="text-red-500 text-xs mt-1">Las contraseñas no coinciden</p>
                )}
              </div>
            </div>

            {/* Password Requirements */}
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="text-sm font-medium text-blue-800 mb-2">Requisitos de la contraseña:</h4>
              <ul className="text-xs text-blue-700 space-y-1">
                <li className={formData.password.length >= 8 ? 'text-green-600' : ''}>✓ Al menos 8 caracteres</li>
                <li className={/(?=.*[a-z])/.test(formData.password) ? 'text-green-600' : ''}>✓ Al menos una letra minúscula</li>
                <li className={/(?=.*[A-Z])/.test(formData.password) ? 'text-green-600' : ''}>✓ Al menos una letra mayúscula</li>
                <li className={/(?=.*\d)/.test(formData.password) ? 'text-green-600' : ''}>✓ Al menos un número</li>
                <li className={/(?=.*[@$!%*?&])/.test(formData.password) ? 'text-green-600' : ''}>✓ Al menos un carácter especial (@$!%*?&)</li>
              </ul>
            </div>

            {/* Only show "Puede crear más inspectores" for Super Admin */}
            {isSuperAdmin && (
              <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <input
                  type="checkbox"
                  name="can_create_admins"
                  checked={formData.can_create_admins}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mt-1"
                  disabled={loading || successMessage}
                />
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Puede crear más inspectores
                  </label>
                  <p className="text-sm text-gray-500 mt-1">
                    Este inspector tendrá permisos para crear otros inspectores en el sistema (solo Super Admin puede otorgar este permiso)
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading || successMessage}
                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <div className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Creando...
                  </div>
                ) : (
                  "Crear Inspector"
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Footer */}
        <footer className="bg-white border-t border-gray-200 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="text-center text-sm text-gray-600">
              <div className="flex justify-center mb-4">
                <img
                  src="../images/cnca-top.png"
                  alt="Logo"
                  className="h-6 w-auto"
                />
              </div>
              <p className="font-semibold mb-2">
                Ministerio de las Culturas, las Artes y el Patrimonio
              </p>
              <p className="mb-2">Gobierno de Chile</p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default CreateInspectorForm;