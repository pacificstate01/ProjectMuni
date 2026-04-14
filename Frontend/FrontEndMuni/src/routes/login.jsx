import styles from "../css/login.module.css";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/authContext";
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import Swal from 'sweetalert2';

const Login = () => {
  const [userrut, setUserrut] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const handleNavigation = (path) => (e) => {
    e.preventDefault();
    navigate(path);
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const formatRut = (rut) => {
    let cleaned = rut.replace(/[^0-9kK]/g, "");
    if (cleaned.length === 0) return "";
    let dv = cleaned.slice(-1);
    let body = cleaned.slice(0, -1);
    body = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return cleaned.length > 1 ? `${body}-${dv}` : cleaned;
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!userrut.trim()) {
      setErrors({ userrut: "RUT requerido" });
      return;
    }
    if (!password.trim()) {
      setErrors({ password: "Contraseña requerida" });
      return;
    }
    setErrors({});

    setLoading(true);
    try {
      // Clean RUT of formatting (dots, dashes) before sending to backend
      const cleanRut = userrut.replace(/[^0-9kK]/g, "");
      const result = await login(cleanRut, password);

      if (result.success) {
        navigate("/menu");
      } else {
        Swal.fire({
          title: "Error de Inicio de Sesión",
          text: result.error || "RUT o contraseña incorrectos.",
          icon: "error",
          confirmButtonColor: "#d33"
        });
      }
    } catch (error) {
      Swal.fire({
        title: "Error de Conexión",
        text: error.message || "No se pudo conectar al servidor.",
        icon: "error",
        confirmButtonColor: "#d33"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-50 to-indigo-100 transition-colors">
      <div className="max-w-6xl w-full mx-auto bg-white rounded-xl shadow-2xl overflow-hidden transition-colors">
        {/* Header */}
        <div className="bg-blue-700 text-white flex justify-between items-center px-8 py-5 shadow-lg transition-colors">
          <div className="flex items-center">
            <div className="flex items-center flex-shrink-0">
              <img
                src="/images/1-logo-muniarica-vertical-blanco.png"
                alt="Logo"
                className="h-35 w-35 object-contain"
              />
            </div>

            <div className="border-l-2 border-blue-400 h-14 mx-6"></div>

            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-bold tracking-wide leading-tight">
                Sistema de Subvenciones Municipales
              </h1>
              <p className="text-sm text-blue-200 tracking-wider uppercase font-medium">
                Secretaría Comunal de Planificación
              </p>
            </div>
          </div>
          <div>
          </div>
        </div>

        <div className="md:flex">
          {/* Left Panel - Login Form */}
          <div className="md:w-1/2 p-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              Bienvenido(a) al Sistema de Subvenciones Municipales
            </h2>
            <p className="text-gray-600 mb-6">
              Ingresa con tus datos, si aún no tienes cuenta{" "}
              <a
                onClick={handleNavigation("/registro")}
                className="text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                regístrate aquí
              </a>
            </p>
            <p className="text-gray-600 mb-6">
              En caso de ser Administrador{" "}
              <a
                onClick={handleNavigation("/admin")}
                className="text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                Ingresa aqui
              </a>
            </p>

            <div className="bg-gray-50 p-6 rounded-lg mb-6 transition-colors">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                INGRESA TUS DATOS PARA INICIAR SESIÓN
              </h3>

              <div className="flex justify-center mb-6">
                <div className="inline-flex rounded-md shadow-sm" role="group">
                  <button
                    type="button"
                    className="px-4 py-2 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-l-lg hover:bg-gray-100 hover:text-blue-700 focus:z-10 focus:ring-2 focus:ring-blue-700 focus:text-blue-700 transition-colors"
                  >
                    RUT
                  </button>
                </div>
              </div>

              <form onSubmit={handleLogin}>
                <div className="mb-4">
                  <label
                    className="block text-gray-700 text-sm font-bold mb-2"
                    htmlFor="username"
                  >
                    RUT<span className="text-red-500 w-100">*</span>
                  </label>
                  <input
                    onChange={(e) => setUserrut(formatRut(e.target.value))}
                    value={userrut}
                    className="shadow appearance-none border bg-white border-gray-300 rounded w-full py-3 px-4 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-500 transition-colors"
                    id="username"
                    type="text"
                    placeholder="Ingresa tu RUT o pasaporte"
                    disabled={loading}
                    maxLength={12}
                  />
                  {errors.userrut && (
                    <p className="text-red-500 text-sm mt-1">
                      {errors.userrut}
                    </p>
                  )}
                </div>
                <div className="mb-6">
                  <label
                    className="block text-gray-700 text-sm font-bold mb-2"
                    htmlFor="password"
                  >
                    Contraseña <span className="text-red-500">*</span>
                  </label>
                  <div className="relative mb-3">
                    <input
                      onChange={(e) => setPassword(e.target.value)}
                      value={password}
                      className="shadow appearance-none border bg-white border-gray-300 rounded w-full py-3 pl-4 pr-10 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-500 transition-colors"
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Ingresa tu contraseña"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={togglePasswordVisibility}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
                      disabled={loading}
                    >
                      {showPassword ? (
                        <EyeSlashIcon className="h-5 w-5" />
                      ) : (
                        <EyeIcon className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-red-500 text-sm mt-1">
                      {errors.password}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full relative py-2.5 px-5 rounded-lg font-medium group overflow-hidden ${styles.gradientBorder} ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {/* Gradient fill (hidden initially) */}
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>

                  {/* Transparent background for theme compatibility */}
                  <div className="absolute inset-0 bg-transparent rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>

                  {/* Text */}
                  <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
                    {loading ? "INICIANDO SESIÓN..." : "INGRESAR"}
                  </span>
                </button>
              </form>
            </div>

            <div className="text-center mb-8">
              <p className="text-gray-600 mb-4">
                Puedes Ingresar utilizando tu Clave Única
              </p>
              <button
                className={`py-3 px-6 rounded-full inline-flex items-center transition-colors transform hover:-translate-y-0.5 ${styles.claveUnicaButton}`}
              >
                <svg
                  className="w-5 h-5 mr-2 text-gray-900 group-hover:text-white transition-colors duration-300 z-30"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                  />
                </svg>
                <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
                  Iniciar sesión con Clave Única
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg text-center transition-colors hover:bg-gray-100">
                <p className="text-gray-700 mb-2">
                  Si aún no has creado tu cuenta
                </p>
                <a
                  onClick={handleNavigation("/registro")}
                  className="text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Ingresa aquí »
                </a>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg text-center transition-colors hover:bg-gray-100">
                <p className="text-gray-700 mb-2">
                  Si desea recuperar su contraseña
                </p>
                <a
                  href="#"
                  className="text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Ingresa aquí »
                </a>
              </div>
            </div>
          </div>

          {/* Right Panel - Information */}
          <div className="md:w-1/2 bg-gradient-to-b from-blue-100 to-blue-200 p-8 transition-colors">
            <div className="bg-white p-6 rounded-lg shadow-md transition-transform hover:-translate-y-1">
              <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <svg
                  className="w-6 h-6 mr-2 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                Postulaciones 2026
              </h3>
              <ul className="list-disc pl-5 space-y-2 text-gray-700 mb-6">
                <li>Paso 1: Marca RUT según corresponda.</li>
                <li>Paso 2: Ingresa Rut y contraseña.</li>
                <li>Paso 3: Completa o actualiza tu perfil.</li>
                <li>
                  Paso 4: Ingresa a Concursos Disponibles y elige el concurso al
                  que deseas postular.
                </li>
              </ul>
            </div>

            <div className="mt-8 bg-white p-6 rounded-lg shadow-md transition-transform hover:-translate-y-1">
              <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <svg
                  className="w-6 h-6 mr-2 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
                Información de Contacto
              </h3>
              <div className="text-gray-700 space-y-2">
                <p>
                  <strong>Secretaría Comunal de Planificación</strong>
                </p>
                <p>
                  <strong>Municipalidad de Arica</strong>
                </p>
                <p>
                  Dirección: Avenida Rafael Sotomayor #415. Teléfono:
                  (+56)432380004
                </p>
              </div>
            </div>
            <div className="bg-blue-700 p-4 mt-4 rounded-lg text-center">
              <div className="flex justify-center div2">
                <img
                  src="/images/Untitled.png"
                  alt="Contacto"
                  className="h-12 w-auto"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
