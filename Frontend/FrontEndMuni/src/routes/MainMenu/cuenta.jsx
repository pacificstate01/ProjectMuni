import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../context/authContext';
import { authAPI } from '../../services/api';
import { REQUISITOS_PASSWORD, soloLetras, sinEspacios, isValidEmail } from '../../utils/formHelpers';
import { Obligatorio, LeyendaObligatorios } from "../../components/forms/Obligatorio";

const Cuenta = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [formData, setFormData] = useState({
    primer_nombre: "",
    segundo_nombre: "",
    primer_apellido: "",
    segundo_apellido: "",
    email: "",
    emailConfirmacion: "",
    cambiarClave: false,
    claveActual: "",
    nuevaClave: "",
    confirmarClave: ""
  });
  const [passwordVisible, setPasswordVisible] = useState({
    claveActual: false,
    nuevaClave: false,
    confirmarClave: false
  });
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const passwordRequirements = REQUISITOS_PASSWORD.map((req) => req.texto);

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        primer_nombre: user.primer_nombre || "",
        segundo_nombre: user.segundo_nombre || "",
        primer_apellido: user.primer_apellido || "",
        segundo_apellido: user.segundo_apellido || "",
        email: user.email || "",
      }));
    }
  }, [user]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    // Names only take letters; the email no spaces
    const filtro = ['primer_nombre', 'segundo_nombre', 'primer_apellido', 'segundo_apellido'].includes(name) ? soloLetras
      : name === 'email' || name === 'emailConfirmacion' ? sinEspacios : null;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : filtro ? filtro(value) : value
    }));

    setErrorMessage("");
    setSuccessMessage("");
  };

  const togglePasswordVisibility = (field) => {
    setPasswordVisible(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const translateErrorMessage = (error) => {
    const errorTranslations = {
      "This password is too short. It must contain at least 8 characters.":
        "La contraseña es demasiado corta. Debe tener al menos 8 caracteres.",
      "This password is too common.":
        "Esta contraseña es muy común.",
      "This password is entirely numeric.":
        "La contraseña no puede ser solo números.",
      "The password is too similar to the username.":
        "La contraseña es muy similar al nombre de usuario.",
      "Enter a valid email address.":
        "Ingresa un correo electrónico válido (ej: nombre@correo.cl).",
      "Authentication credentials were not provided.":
        "Credenciales de autenticación no proporcionadas.",
      "Current password is incorrect.":
        "La contraseña actual es incorrecta.",
      "Passwords do not match.":
        "Las contraseñas no coinciden.",
      "Internal server error":
        "Error interno del servidor",
      "Error updating password":
        "Error al actualizar la contraseña"
    };

    if (Array.isArray(error)) {
      return errorTranslations[error[0]] || error[0];
    }

    return errorTranslations[error] || error;
  };

  const esNatural = user?.person_type === 'natural';
  // A new email is typed twice, as at sign-up: every notification goes there
  const emailCambiado = formData.email.trim().toLowerCase() !== (user?.email || "").toLowerCase();

  // The same rules as the sign-up (the server checks them again)
  const problemaDelFormulario = () => {
    if (esNatural) {
      if (!formData.primer_nombre.trim()) return "Ingresa tu primer nombre.";
      if (!formData.primer_apellido.trim()) return "Ingresa tu primer apellido.";
      if (!formData.segundo_apellido.trim()) return "Ingresa tu segundo apellido.";
    }
    if (!isValidEmail(formData.email)) return "Ingresa un correo electrónico válido (ej: nombre@correo.cl).";
    if (emailCambiado && formData.email.trim().toLowerCase() !== formData.emailConfirmacion.trim().toLowerCase()) {
      return "Los correos electrónicos no coinciden: escribe el nuevo correo dos veces.";
    }
    if (formData.cambiarClave) {
      if (!formData.claveActual) return "Ingresa tu contraseña actual.";
      const faltantes = REQUISITOS_PASSWORD.filter((req) => !req.cumple(formData.nuevaClave));
      if (faltantes.length > 0) {
        return `La nueva contraseña debe tener: ${faltantes.map((req) => req.texto.toLowerCase()).join(", ")}.`;
      }
      if (formData.nuevaClave !== formData.confirmarClave) return "Las contraseñas no coinciden.";
    }
    return "";
  };

  const mensajeDeError = (error) => {
    const errorData = error.response?.data;
    if (!errorData) return "Error de conexión. Intenta nuevamente.";
    if (typeof errorData === 'object') {
      if (errorData.detail) return translateErrorMessage(errorData.detail);
      const primero = errorData[Object.keys(errorData)[0]];
      return translateErrorMessage(Array.isArray(primero) ? primero[0] : primero);
    }
    return "Error al actualizar los datos.";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    // Everything is checked before saving anything: a wrong password field no longer
    // leaves the names saved and the password unchanged
    const problema = problemaDelFormulario();
    if (problema) {
      setErrorMessage(problema);
      return;
    }

    setLoading(true);
    try {
      const updateData = { email: formData.email.trim() };
      if (esNatural) {
        Object.assign(updateData, {
          primer_nombre: formData.primer_nombre,
          segundo_nombre: formData.segundo_nombre,
          primer_apellido: formData.primer_apellido,
          segundo_apellido: formData.segundo_apellido,
        });
      }
      let response;
      try {
        response = await authAPI.updateProfile(updateData);
      } catch (error) {
        console.error('Error updating profile:', error);
        setErrorMessage(mensajeDeError(error));
        return;
      }
      updateUser(response.data);

      if (formData.cambiarClave) {
        try {
          await authAPI.changePassword({
            current_password: formData.claveActual,
            new_password: formData.nuevaClave,
            confirm_password: formData.confirmarClave
          });
        } catch (error) {
          setErrorMessage(`Tus datos se guardaron, pero la contraseña no se cambió: ${mensajeDeError(error)}`);
          return;
        }
      }

      setSuccessMessage("¡Datos actualizados correctamente!");
      setFormData(prev => ({
        ...prev,
        emailConfirmacion: "",
        cambiarClave: false,
        claveActual: "",
        nuevaClave: "",
        confirmarClave: ""
      }));
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    navigate(-1);
  };

  const getFullName = () => {
    if (!user) return "";
    if (user.person_type === 'natural') {
      return `${user.primer_nombre || ''} ${user.primer_apellido || ''}`.trim();
    } else {
      return user.razon_social || user.username;
    }
  };

  const getPersonTypeDisplay = () => {
    if (!user) return "";
    return user.person_type === 'natural' ? 'Persona Natural' : 'Persona Jurídica';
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
                <p className="text-blue-100 text-sm mt-1">
                  Mi cuenta {user && `| ${getFullName()}`}
                </p>
              </div>
            </div>
            <button
              onClick={handleBack}
              className="btn btn-secundario flex items-center ml-4"
            >
              <span>Volver</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-2xl overflow-hidden">
        <div className="p-8">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">
              Actualizar Mis Datos
            </h2>
            <div className="w-24 h-1 bg-gray-300 mx-auto"></div>
          </div>

          {/* Success Message */}
          {successMessage && (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-6 text-center">
              {successMessage}
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6 text-center">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <LeyendaObligatorios className="mb-6" />
            {/* Tipo de Persona */}
            <div className="mb-8">
              <label className="block text-gray-700 text-sm font-bold mb-4">
                Tipo de Persona
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`p-3 border-2 rounded-md text-center ${user?.person_type === 'natural'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-gray-50 border-gray-300 text-gray-500'
                  }`}>
                  <span className="font-medium">
                    Persona Natural {user?.person_type === 'natural' && <span className="text-green-600 ml-2">✓</span>}
                  </span>
                </div>
                <div className={`p-3 border-2 rounded-md text-center ${user?.person_type === 'juridica'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-gray-50 border-gray-300 text-gray-500'
                  }`}>
                  <span className="font-medium">
                    Persona Jurídica {user?.person_type === 'juridica' && <span className="text-green-600 ml-2">✓</span>}
                  </span>
                </div>
              </div>
              <p className="text-gray-500 text-sm mt-2 text-center">
                {getPersonTypeDisplay()} - Este campo no se puede modificar
              </p>
            </div>

            <div className="border-t border-gray-300 my-6"></div>

            {/* Form Fields */}
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-gray-700 text-sm font-bold mb-2">
                    Primer Nombre<Obligatorio />
                  </label>
                  <input
                    type="text"
                    name="primer_nombre"
                    value={formData.primer_nombre}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                    disabled={user?.person_type === 'juridica'}
                  />
                  {user?.person_type === 'juridica' && (
                    <p className="text-gray-500 text-xs mt-1">
                      No aplica para Persona Jurídica
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-gray-700 text-sm font-bold mb-2">
                    Segundo Nombre
                  </label>
                  <input
                    type="text"
                    name="segundo_nombre"
                    value={formData.segundo_nombre}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={user?.person_type === 'juridica'}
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
                    name="primer_apellido"
                    value={formData.primer_apellido}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                    disabled={user?.person_type === 'juridica'}
                  />
                </div>
                <div>
                  <label className="block text-gray-700 text-sm font-bold mb-2">
                    Segundo Apellido{esNatural && <Obligatorio />}
                  </label>
                  <input
                    type="text"
                    name="segundo_apellido"
                    value={formData.segundo_apellido}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required={esNatural}
                    maxLength={100}
                    disabled={user?.person_type === 'juridica'}
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-700 text-sm font-bold mb-2">
                  Correo electrónico<Obligatorio />
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  maxLength={254}
                  required
                />
                <p className="text-gray-500 text-xs mt-1">
                  Aquí llegan los avisos de tus postulaciones (envío, subsanaciones y resultados).
                </p>
              </div>

              {emailCambiado && (
                <div>
                  <label className="block text-gray-700 text-sm font-bold mb-2">
                    Confirma el nuevo correo electrónico<Obligatorio />
                  </label>
                  <input
                    type="email"
                    name="emailConfirmacion"
                    value={formData.emailConfirmacion}
                    onChange={handleInputChange}
                    onPaste={(e) => e.preventDefault()}
                    autoComplete="off"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    maxLength={254}
                    placeholder="Escríbelo otra vez"
                    required
                  />
                </div>
              )}

              {/* Razon Social for Persona Jurídica */}
              {user?.person_type === 'juridica' && (
                <div>
                  <label className="block text-gray-700 text-sm font-bold mb-2">
                    Razón Social<Obligatorio />
                  </label>
                  <input
                    type="text"
                    value={user.razon_social || ""}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100"
                    disabled
                  />
                  <p className="text-gray-500 text-xs mt-1">
                    La razón social no se puede modificar desde esta interfaz
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-gray-300 my-6"></div>

            {/* Cambiar Clave Checkbox */}
            <div className="mb-6">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  name="cambiarClave"
                  checked={formData.cambiarClave}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-gray-700 font-bold">Cambiar Contraseña</span>
              </label>
            </div>

            {/* Password Fields */}
            {formData.cambiarClave && (
              <div className="mb-8">
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-gray-800 mb-2">
                    Cambio de Contraseña
                  </h3>
                  <div className="w-16 h-1 bg-gray-300 mx-auto"></div>
                </div>

                <div className="space-y-4 bg-gray-50 p-6 rounded-lg border border-gray-200">
                  {/* Current Password */}
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      Contraseña Actual<Obligatorio />
                    </label>
                    <div className="relative">
                      <input
                        type={passwordVisible.claveActual ? "text" : "password"}
                        name="claveActual"
                        value={formData.claveActual}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                        placeholder="Ingresa tu contraseña actual"
                        required
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                        onClick={() => togglePasswordVisibility('claveActual')}
                      >
                        {passwordVisible.claveActual ? (
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      Nueva Contraseña<Obligatorio />
                    </label>
                    <div className="relative">
                      <input
                        type={passwordVisible.nuevaClave ? "text" : "password"}
                        name="nuevaClave"
                        value={formData.nuevaClave}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                        placeholder="Ingresa la nueva contraseña"
                        required
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                        onClick={() => togglePasswordVisibility('nuevaClave')}
                      >
                        {passwordVisible.nuevaClave ? (
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                          </svg>
                        )}
                      </button>
                    </div>

                    {/* Password Requirements */}
                    <div className="mt-3">
                      <p className="text-sm font-medium text-gray-700 mb-2">Requisitos de la contraseña:</p>
                      <ul className="text-xs text-gray-600 space-y-1">
                        {passwordRequirements.map((req, index) => (
                          <li key={index} className="flex items-center">
                            <svg className="w-3 h-3 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            {req}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                      Confirmar Contraseña<Obligatorio />
                    </label>
                    <div className="relative">
                      <input
                        type={passwordVisible.confirmarClave ? "text" : "password"}
                        name="confirmarClave"
                        value={formData.confirmarClave}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                        placeholder="Repite la nueva contraseña"
                        required
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                        onClick={() => togglePasswordVisibility('confirmarClave')}
                      >
                        {passwordVisible.confirmarClave ? (
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="border-t border-gray-300 my-6"></div>

            {/* Submit Button */}
            <div className="flex justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={handleBack}
                className="btn btn-secundario btn-grande"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primario btn-grande flex items-center"
              >
                {loading ? (
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                ) : null}
                {loading ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Cuenta;