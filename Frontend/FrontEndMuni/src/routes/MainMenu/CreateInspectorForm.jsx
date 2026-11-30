import React, { useEffect, useState } from "react";
import { adminAPI } from "../../services/api";
import { useNavigate } from "react-router-dom";
import Swal from '../../utils/swal';
import { calculateRutVerificationDigit, soloLetras, sinEspacios } from "../../utils/formHelpers";
import { Obligatorio, LeyendaObligatorios } from "../../components/forms/Obligatorio";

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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const adminUser = JSON.parse(localStorage.getItem('admin_user') || '{}');

  const isSuperAdmin = adminUser?.is_superuser;

  // Only the superadmin creates the Inspector Jefe, and only while there is no active one
  const [jefeActivo, setJefeActivo] = useState(null);
  useEffect(() => {
    if (!isSuperAdmin) return;
    adminAPI.listInspectors()
      .then(({ data }) => setJefeActivo(
        (data || []).find((u) => u.can_create_admins && !u.is_superuser && u.is_active) || null))
      .catch(() => setJefeActivo(null));
  }, [isSuperAdmin]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name === 'rut') {
      const rutValue = value.replace(/\D/g, '').slice(0, 8);
      const formatted = rutValue.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      const dv = calculateRutVerificationDigit(rutValue);
      setFormData((prev) => ({
        ...prev,
        [name]: formatted,
        rut_verificador: dv
      }));
    }
    else if (name === 'rut_verificador') {
      // DV is auto-calculated, ignore manual input
      return;
    }
    else {
      // Names only take letters; the email no spaces
      const filtro = name === 'primer_nombre' || name === 'primer_apellido' ? soloLetras
        : name === 'email' ? sinEspacios : null;
      setFormData((prev) => ({
        ...prev,
        [name]: type === "checkbox" ? checked : filtro ? filtro(value) : value,
      }));
    }
  };

  const onCancel = () => {
    navigate(-1);
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const toggleConfirmPasswordVisibility = () => {
    setShowConfirmPassword(!showConfirmPassword);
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

    const cleanRut = formData.rut.replace(/\D/g, '');

    // Simple validation
    if (formData.password !== formData.confirmPassword) {
      Swal.fire({
          title: "Error",
          text: "Las contraseñas no coinciden",
          icon: "error",
          confirmButtonColor: "#d33"
      });
      setLoading(false);
      return;
    }

    // Password strength validation
    const passwordErrors = validatePassword(formData.password);
    if (passwordErrors.length > 0) {
      Swal.fire({
          title: "Contraseña inválida",
          text: `La contraseña debe contener: ${passwordErrors.join(', ')}`,
          icon: "warning",
          confirmButtonColor: "#f59e0b"
      });
      setLoading(false);
      return;
    }

    if (!cleanRut) {
      Swal.fire({
          title: "Error",
          text: "El RUT es requerido",
          icon: "error",
          confirmButtonColor: "#d33"
      });
      setLoading(false);
      return;
    }

    if (cleanRut.length < 7 || cleanRut.length > 8) {
      Swal.fire({
          title: "Error",
          text: "El RUT debe tener 7 u 8 dígitos",
          icon: "error",
          confirmButtonColor: "#d33"
      });
      setLoading(false);
      return;
    }

    if (!formData.rut_verificador) {
      Swal.fire({
          title: "Error",
          text: "El dígito verificador (DV) es requerido",
          icon: "error",
          confirmButtonColor: "#d33"
      });
      setLoading(false);
      return;
    }

    if (!formData.primer_nombre) {
      Swal.fire({
          title: "Error",
          text: "El primer nombre es requerido",
          icon: "error",
          confirmButtonColor: "#d33"
      });
      setLoading(false);
      return;
    }

    if (!formData.primer_apellido) {
      Swal.fire({
          title: "Error",
          text: "El primer apellido es requerido",
          icon: "error",
          confirmButtonColor: "#d33"
      });
      setLoading(false);
      return;
    }

    try {

      const { confirmPassword, ...inspectorData } = formData;


      inspectorData.rut_completo = `${cleanRut}${formData.rut_verificador}`;
      inspectorData.rut = cleanRut;


      const response = await adminAPI.createInspector(inspectorData);


      if (response.data && response.data.message) {
        await Swal.fire({
          title: "¡Éxito!",
          text: response.data.message,
          icon: "success",
          confirmButtonColor: "#3085d6",
        });
        navigate('/admin/dashboard');
      } else {
        Swal.fire({
          title: "Error",
          text: "Respuesta inesperada del servidor",
          icon: "error",
          confirmButtonColor: "#d33"
        });
      }

    } catch (err) {
      console.error("Full error:", err);
      console.error("Error response:", err.response);

      let errorMsg = "Error al crear la cuenta";
      
      if (err.response?.data?.error) {
        errorMsg = err.response.data.error;
      } else if (err.response?.data?.detail) {
        errorMsg = err.response.data.detail;
      } else if (err.response?.data) {
        const errors = err.response.data;
        if (typeof errors === 'object') {
          const errorMessages = Object.values(errors).flat();
          errorMsg = errorMessages.join(', ');
        }
      } else if (err.message) {
        errorMsg = err.message;
      }

      Swal.fire({
          title: "Error",
          text: errorMsg,
          icon: "error",
          confirmButtonColor: "#d33"
      });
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
                src="/images/1-logo-muniarica-vertical-azul.png"
                alt="Logo"
                className="h-50 w-50"
              />
              <div className="border-l-2 border-gray-400 h-16 mx-4"></div>
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">
                  Secretaría Comunal de Planificación
                </h1>
                <p className="text-sm text-gray-600">
                  Municipalidad de Arica
                </p>
                <p className="text-sm text-blue-600 font-semibold">
                  Crear nueva cuenta de funcionario
                </p>
                {adminUser && (
                  <p className="text-xs text-gray-500">
                    Conectado como: {adminUser.primer_nombre} {adminUser.primer_apellido}
                    {isSuperAdmin && (
                      <span className="ml-2 bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">
                        Superadministrador
                      </span>
                    )}
                    {adminUser.can_create_admins && !isSuperAdmin && (
                      <span className="ml-2 bg-purple-100 text-purple-800 px-2 py-1 rounded-full text-xs">
                        Inspector Jefe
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
            {formData.can_create_admins ? "Crear Inspector Jefe" : "Crear nuevo revisor"}
          </h3>

          <form onSubmit={handleSubmit} className="space-y-6">
            <LeyendaObligatorios />
            {/* Nombre y Apellido Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Primer Nombre<Obligatorio />
                </label>
                <input
                  type="text"
                  name="primer_nombre"
                  value={formData.primer_nombre}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Juan"
                  required
                  disabled={loading}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Primer Apellido<Obligatorio />
                </label>
                <input
                  type="text"
                  name="primer_apellido"
                  value={formData.primer_apellido}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Pérez"
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Correo electrónico<Obligatorio />
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="nombre@muni.cl"
                required
                disabled={loading}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  RUT * (7 u 8 dígitos)
                </label>
                <input
                  type="text"
                  name="rut"
                  value={formData.rut}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="12.345.678"
                  maxLength="10"
                  required
                  disabled={loading}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  DV * (1 dígito)
                </label>
                <input
                  type="text"
                  name="rut_verificador"
                  value={formData.rut_verificador}
                  readOnly
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none bg-gray-100 cursor-not-allowed"
                  placeholder="-"
                  maxLength="1"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">Auto-calculado</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contraseña<Obligatorio />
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
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                    disabled={loading}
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
                  Confirmar Contraseña<Obligatorio />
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
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={toggleConfirmPasswordVisibility}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                    disabled={loading}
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

            {/* Only the superadmin sees it; there is a single Inspector Jefe */}
            {isSuperAdmin && (
              <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <input
                  type="checkbox"
                  id="can_create_admins"
                  name="can_create_admins"
                  checked={formData.can_create_admins}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mt-1 disabled:opacity-50"
                  disabled={loading || Boolean(jefeActivo)}
                />
                <div>
                  <label htmlFor="can_create_admins" className={`block text-sm font-medium ${jefeActivo ? "text-gray-400" : "text-gray-700"}`}>
                    Es Inspector Jefe
                  </label>
                  {jefeActivo ? (
                    <p className="text-sm text-amber-700 mt-1">
                      Ya hay un Inspector Jefe activo ({jefeActivo.primer_nombre} {jefeActivo.primer_apellido}).
                      Para reemplazarlo, deshabilítelo primero desde Gestión de revisores.
                    </p>
                  ) : (
                    <p className="text-sm text-gray-500 mt-1">
                      Solo puede haber uno. Podrá crear y gestionar las cuentas de los revisores, anular postulaciones y eliminar concursos sin postulaciones.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-gray-100">
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-4 focus:outline-none focus:ring-gray-200 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:outline-none focus:ring-blue-300 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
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
                  "Crear cuenta"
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
                  src="/images/1-logo-muniarica-horizontal-azul.png"
                  alt="Logo"
                  className="h-20"
                />
              </div>
              <p className="font-semibold mb-2">
                Secretaría Comunal de Planificación
              </p>
              <p className="mb-2">Municipalidad de Arica</p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default CreateInspectorForm;