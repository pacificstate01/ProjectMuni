import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from '../context/authContext';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import Swal from '../utils/swal';
import { soloLetras, soloPasaporte, sinEspacios } from "../utils/formHelpers";
import { Obligatorio, LeyendaObligatorios } from "../components/forms/Obligatorio";

// Characters each field accepts while typing
const FILTROS_REGISTRO = {
  primerNombre: soloLetras,
  segundoNombre: soloLetras,
  primerApellido: soloLetras,
  segundoApellido: soloLetras,
  passport: soloPasaporte,
  email: sinEspacios,
};

const Registro = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    identificationType: "rut",
    rut: "",
    rutVerificador: "",
    passport: "",
    personType: "natural",
    primerNombre: "",
    segundoNombre: "",
    primerApellido: "",
    segundoApellido: "",
    razonSocial: "",
    email: "",
    contraseña: "",
    repetirContraseña: "",
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Chilean RUT DV auto-calculation (Módulo 11)
  const calcularDV = (rutBody) => {
    if (!rutBody || rutBody.length < 7) return '';
    const factors = [2, 3, 4, 5, 6, 7];
    const digits = rutBody.split('').reverse();
    let total = 0;
    for (let i = 0; i < digits.length; i++) {
      total += parseInt(digits[i]) * factors[i % 6];
    }
    const remainder = 11 - (total % 11);
    if (remainder === 11) return '0';
    if (remainder === 10) return 'K';
    return String(remainder);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name === "rut") {
      const onlyNumbers = value.replace(/\D/g, '').slice(0, 8);
      const formatted = onlyNumbers.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      const dv = calcularDV(onlyNumbers);
      setFormData(prev => ({
        ...prev,
        [name]: formatted,
        rutVerificador: dv
      }));
    }
    else if (name === "rutVerificador") {
      // DV is now auto-calculated, ignore manual input
      return;
    }
    else {
      const filtro = FILTROS_REGISTRO[name];
      setFormData(prev => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : filtro ? filtro(value) : value
      }));
    }

    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const toggleConfirmPasswordVisibility = () => {
    setShowConfirmPassword(!showConfirmPassword);
  };

  const validateForm = () => {
    const newErrors = {};

    if (formData.identificationType === "rut") {
      const rawRut = formData.rut.replace(/\D/g, '');
      if (!rawRut) newErrors.rut = "RUT requerido";
      else if (rawRut.length < 7 || rawRut.length > 8) newErrors.rut = "El RUT debe tener 7 u 8 dígitos";

      if (!formData.rutVerificador.trim()) newErrors.rutVerificador = "DV requerido";
      else if (!/^[0-9K]$/i.test(formData.rutVerificador)) newErrors.rutVerificador = "DV debe ser número o K";
    } else {
      if (!formData.passport.trim()) newErrors.passport = "Pasaporte requerido";
    }

    if (formData.personType === "natural") {
      if (!formData.primerNombre.trim()) newErrors.primerNombre = "Primer nombre requerido";
      if (!formData.primerApellido.trim()) newErrors.primerApellido = "Primer apellido requerido";
      if (!formData.segundoApellido.trim()) newErrors.segundoApellido = "Segundo apellido requerido";
    } else {
      if (!formData.razonSocial.trim()) newErrors.razonSocial = "Razón social requerida";
    }

    if (!formData.email.trim()) newErrors.email = "Correo electrónico requerido";
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = "Correo electrónico inválido";

    if (formData.contraseña !== formData.repetirContraseña) {
      newErrors.repetirContraseña = "Las contraseñas no coinciden";
    }

    return newErrors;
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

    const formErrors = validateForm();
    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      return;
    }

    setLoading(true);
    setErrors({});
    setSuccessMessage("");

    try {
      const cleanRutBody = formData.identificationType === "rut" 
          ? formData.rut.replace(/\D/g, '') 
          : "";

      const registrationData = {
        username: formData.identificationType === "rut"
          ? `${cleanRutBody}${formData.rutVerificador.toUpperCase()}`
          : formData.passport,
        contraseña: formData.contraseña,
        repetir_contraseña: formData.repetirContraseña,
        email: formData.email,
        identification_type: formData.identificationType,
        rut: cleanRutBody,
        rut_verificador: formData.rutVerificador,
        rut_completo: formData.identificationType === "rut" ?
          `${cleanRutBody}${formData.rutVerificador.toUpperCase()}` : null,
        passport: formData.passport,
        person_type: formData.personType,
        primer_nombre: formData.primerNombre,
        segundo_nombre: formData.segundoNombre,
        primer_apellido: formData.primerApellido,
        segundo_apellido: formData.segundoApellido,
        razon_social: formData.razonSocial,
      };

      const passwordErrors = validatePassword(formData.contraseña);
      if (passwordErrors.length > 0) {
        Swal.fire({
          title: "Contraseña inválida",
          text: `La contraseña debe contener: ${passwordErrors.join(', ')}`,
          icon: "warning",
          confirmButtonColor: "#f59e0b",
        });
        setLoading(false);
        return;
      }

      const result = await register(registrationData);

      if (result.success) {
        await Swal.fire({
          title: "¡Usuario registrado!",
          text: "Su cuenta ha sido creada exitosamente.",
          icon: "success",
          confirmButtonColor: "#3085d6",
        });
        navigate('/');
      } else {
        Swal.fire({
          title: "Error en el registro",
          text: result.error || "Hubo un problema al crear su cuenta.",
          icon: "error",
          confirmButtonColor: "#d33",
        });
      }
    } catch (error) {
      console.error("Registration error:", error);
      Swal.fire({
        title: "Error de conexión",
        text: error.message || "No se pudo conectar al servidor.",
        icon: "error",
        confirmButtonColor: "#d33",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      {/* Header */}
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-2xl overflow-hidden mb-6">
        <div className="bg-blue-700 text-white py-6 px-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center">
              <img
                src="./images/1-logo-muniarica-horizontal-blanco.png"
                alt="Logo CNCA"
                className="h-20"
              />
              <div className="border-l-2 border-gray-400 h-16 mx-4"></div>
              <div>
                <h1 className="text-2xl font-bold">Secretaría Comunal de Planificación</h1>
                <p className="text-blue-100 text-sm mt-1">Autenticación</p>
              </div>
            </div>
            <button
              onClick={handleCancel}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg flex items-center transition-colors"
            >
              <span>Cancelar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-2xl overflow-hidden">
        <div className="p-8">
          {/* Page Title */}
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">
              Crear usuario
            </h2>
            <div className="w-24 h-1 bg-gray-300 mx-auto"></div>
          </div>

          <form onSubmit={handleSubmit}>
            <LeyendaObligatorios className="mb-6" />
            {/* RUT/Passport Section */}
            <div className="mb-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="identificationType"
                    value="rut"
                    checked={formData.identificationType === "rut"}
                    onChange={handleInputChange}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-gray-700">RUT</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="identificationType"
                    value="passport"
                    checked={formData.identificationType === "passport"}
                    onChange={handleInputChange}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-gray-700">Pasaporte</span>
                </label>
              </div>

              {formData.identificationType === "rut" ? (
                <div className="grid grid-cols-4 gap-4">
                  <div className="col-span-3">
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      RUT * (7 u 8 dígitos)
                    </label>
                    <input
                      type="text"
                      name="rut"
                      value={formData.rut}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.rut ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="12.345.678"
                      disabled={loading}
                      maxLength={10}
                    />
                    {errors.rut && <p className="text-red-500 text-xs mt-1">{errors.rut}</p>}
                  </div>
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      DV<Obligatorio />
                    </label>
                    <input
                      type="text"
                      name="rutVerificador"
                      value={formData.rutVerificador}
                      readOnly
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none bg-gray-100 cursor-not-allowed ${errors.rutVerificador ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="-"
                      maxLength={1}
                    />
                    {errors.rutVerificador && <p className="text-red-500 text-xs mt-1">{errors.rutVerificador}</p>}
                    <p className="text-gray-500 text-xs mt-1">
                      Auto-calculado
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-gray-700 text-sm font-bold mb-2">
                    Pasaporte<Obligatorio />
                  </label>
                  <input
                    type="text"
                    name="passport"
                    value={formData.passport}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.passport ? 'border-red-500' : 'border-gray-300'
                      }`}
                    placeholder="EJ. AA00251253"
                    disabled={loading}
                  />
                  {errors.passport && <p className="text-red-500 text-xs mt-1">{errors.passport}</p>}
                </div>
              )}
            </div>

            {/* Person Type */}
            <div className="mb-8">
              <label className="block text-gray-700 text-sm font-bold mb-4">
                Tipo de Persona
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="personType"
                    value="natural"
                    checked={formData.personType === "natural"}
                    onChange={handleInputChange}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-gray-700">Persona Natural (Representante legal)</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="personType"
                    value="juridica"
                    checked={formData.personType === "juridica"}
                    onChange={handleInputChange}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-gray-700">Persona Jurídica</span>
                </label>
              </div>
            </div>

            {/* Dynamic Fields based on Person Type */}
            {formData.personType === "natural" ? (
              <div className="space-y-6 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      Primer Nombre<Obligatorio />
                    </label>
                    <input
                      type="text"
                      name="primerNombre"
                      value={formData.primerNombre}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.primerNombre ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="Primer nombre"
                      disabled={loading}
                    />
                    {errors.primerNombre && <p className="text-red-500 text-xs mt-1">{errors.primerNombre}</p>}
                  </div>
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      Segundo Nombre
                    </label>
                    <input
                      type="text"
                      name="segundoNombre"
                      value={formData.segundoNombre}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Segundo nombre"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      Primer Apellido<Obligatorio />
                    </label>
                    <input
                      type="text"
                      name="primerApellido"
                      value={formData.primerApellido}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.primerApellido ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="Primer apellido"
                      disabled={loading}
                    />
                    {errors.primerApellido && <p className="text-red-500 text-xs mt-1">{errors.primerApellido}</p>}
                  </div>
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      Segundo Apellido<Obligatorio />
                    </label>
                    <input
                      type="text"
                      name="segundoApellido"
                      value={formData.segundoApellido}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.segundoApellido ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="Segundo apellido"
                      disabled={loading}
                    />
                    {errors.segundoApellido && <p className="text-red-500 text-xs mt-1">{errors.segundoApellido}</p>}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mb-6">
                <div>
                  <label className="block text-gray-700 text-sm font-bold mb-2">
                    Razón Social<Obligatorio />
                  </label>
                  <input
                    type="text"
                    name="razonSocial"
                    value={formData.razonSocial}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.razonSocial ? 'border-red-500' : 'border-gray-300'
                      }`}
                    placeholder="Razón social"
                    disabled={loading}
                  />
                  {errors.razonSocial && <p className="text-red-500 text-xs mt-1">{errors.razonSocial}</p>}
                </div>
              </div>
            )}

            {/* Email */}
            <div className="mb-6">
              <label className="block text-gray-700 text-sm font-bold mb-2">
                E-Mail<Obligatorio />
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.email ? 'border-red-500' : 'border-gray-300'
                  }`}
                placeholder="ejemplo@email.com"
                disabled={loading}
              />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
            </div>

            {/* Passwords with Toggle */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-gray-700 text-sm font-bold mb-2">
                  Contraseña<Obligatorio />
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="contraseña"
                    value={formData.contraseña}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10 ${errors.contraseña ? 'border-red-500' : 'border-gray-300'
                      }`}
                    placeholder="Contraseña"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                    disabled={loading}
                  >
                    {showPassword ? (
                      <EyeSlashIcon className="h-5 w-5" />
                    ) : (
                      <EyeIcon className="h-5 w-5" />
                    )}
                  </button>
                </div>
                {errors.contraseña && <p className="text-red-500 text-xs mt-1">{errors.contraseña}</p>}
              </div>

              <div>
                <label className="block text-gray-700 text-sm font-bold mb-2">
                  Repita Contraseña<Obligatorio />
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="repetirContraseña"
                    value={formData.repetirContraseña}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10 ${errors.repetirContraseña ? 'border-red-500' : 'border-gray-300'
                      }`}
                    placeholder="Repita contraseña"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={toggleConfirmPasswordVisibility}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                    disabled={loading}
                  >
                    {showConfirmPassword ? (
                      <EyeSlashIcon className="h-5 w-5" />
                    ) : (
                      <EyeIcon className="h-5 w-5" />
                    )}
                  </button>
                </div>
                {errors.repetirContraseña && <p className="text-red-500 text-xs mt-1">{errors.repetirContraseña}</p>}
              </div>
            </div>
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="text-sm font-medium text-blue-800 mb-2">Requisitos de la contraseña:</h4>
              <ul className="text-xs text-blue-700 space-y-1">
                <li className={formData.contraseña.length >= 8 ? 'text-green-600' : ''}>✓ Al menos 8 caracteres</li>
                <li className={/(?=.*[a-z])/.test(formData.contraseña) ? 'text-green-600' : ''}>✓ Al menos una letra minúscula</li>
                <li className={/(?=.*[A-Z])/.test(formData.contraseña) ? 'text-green-600' : ''}>✓ Al menos una letra mayúscula</li>
                <li className={/(?=.*\d)/.test(formData.contraseña) ? 'text-green-600' : ''}>✓ Al menos un número</li>
                <li className={/(?=.*[@$!%*?&])/.test(formData.contraseña) ? 'text-green-600' : ''}>✓ Al menos un carácter especial (@$!%*?&)</li>
              </ul>
            </div>
            {/* Buttons */}
            <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-gray-100">
              <button
                type="button"
                onClick={handleCancel}
                disabled={loading}
                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-4 focus:outline-none focus:ring-gray-200 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading || successMessage}
                className="text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:outline-none focus:ring-blue-300 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {loading ? (
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                ) : null}
                {loading ? 'REGISTRANDO...' : 'Registrarse'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Registro;