import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/authContext";
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import Swal from '../utils/swal';
import { formatRut, soloPasaporte } from "../utils/formHelpers";
import { destinoRecordado, destinoSeguro, olvidarDestino } from "../utils/destinoLogin";
import { Obligatorio } from "../components/forms/Obligatorio";
import SelectorOpciones from "../components/forms/SelectorOpciones";

// The account is found by what the applicant registered with: a RUT (stored as
// "12345678K") or a passport (letters and digits, in capitals, as the sign-up keeps it).
// The passport has no maxLength: soloPasaporte cuts it at 9 after removing spaces, so a
// pasted "AB 1234567" keeps its last digit (the browser would cut it before).
const TIPOS = {
  rut: { texto: "RUT", placeholder: "12.345.678-9", maxLength: 12, vacio: "Ingresa tu RUT." },
  passport: { texto: "Pasaporte", placeholder: "N° de pasaporte", vacio: "Ingresa tu número de pasaporte." },
};

const Login = () => {
  const [tipo, setTipo] = useState("rut");
  const [userrut, setUserrut] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const handleNavigation = (path) => (e) => {
    e.preventDefault();
    navigate(path);
  };

  const handleForgotPassword = (e) => {
    e.preventDefault();
    navigate("/recuperar");
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };




  const cambiarTipo = (nuevo) => {
    setTipo(nuevo);
    setUserrut("");
    setErrors({});
  };

  const cambiarIdentificador = (valor) =>
    setUserrut(tipo === "rut" ? formatRut(valor) : soloPasaporte(valor));

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!userrut.trim()) {
      setErrors({ userrut: TIPOS[tipo].vacio });
      return;
    }
    if (!password.trim()) {
      setErrors({ password: "Ingresa tu contraseña." });
      return;
    }
    setErrors({});

    setLoading(true);
    try {
      // A RUT goes without its dots and hyphen ("12345678K"), as the account stores it
      const identificador = tipo === "rut" ? userrut.replace(/[^0-9kK]/g, "").toUpperCase() : soloPasaporte(userrut);
      const result = await login(identificador, password, TIPOS[tipo].texto);

      if (result.success) {
        // Back to the page that asked to log in (e.g. the link of an email), also when an
        // expired session reloaded this page; only pages of this site
        const destino = destinoSeguro(location.state?.desde) ?? destinoSeguro(destinoRecordado());
        olvidarDestino();
        navigate(destino ?? "/menu");
      } else {
        Swal.fire({
          title: "Error de Inicio de Sesión",
          text: result.error || `${TIPOS[tipo].texto} o contraseña incorrectos.`,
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

        <div className="md:flex md:items-stretch bg-gradient-to-b from-blue-100 to-blue-200">
          {/* Left Panel - Login Form: one large window, aligned with the top of the first
              card and the bottom of the banner of the right panel */}
          <div className="md:w-1/2 p-8 md:pr-4 flex">
            <div className="w-full bg-white rounded-lg shadow-md border border-gray-100 p-6 flex flex-col">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              Bienvenido(a) al Sistema de Subvenciones Municipales
            </h2>
            <p className="text-gray-600 mb-5">
              Ingresa con tus datos, si aún no tienes cuenta{" "}
              <a
                onClick={handleNavigation("/registro")}
                className="text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                regístrate aquí
              </a>
            </p>

            <div className="bg-gray-50 p-6 rounded-lg mb-5 transition-colors">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                INGRESA TUS DATOS PARA INICIAR SESIÓN
              </h3>

              <form onSubmit={handleLogin}>
                <div className="mb-4">
                  <p className="block text-gray-700 text-sm font-bold mb-2">Ingresas con</p>
                  <div className="mb-3">
                    <SelectorOpciones
                      nombre="Ingresas con"
                      opciones={[{ valor: "rut", texto: "RUT" }, { valor: "passport", texto: "Pasaporte" }]}
                      valor={tipo}
                      onChange={cambiarTipo}
                      disabled={loading}
                    />
                  </div>
                  <label
                    className="block text-gray-700 text-sm font-bold mb-2"
                    htmlFor="username"
                  >
                    {tipo === "rut" ? "RUT" : "N° de pasaporte"}<Obligatorio />
                  </label>
                  <input
                    onChange={(e) => cambiarIdentificador(e.target.value)}
                    value={userrut}
                    className="shadow appearance-none border bg-white border-gray-300 rounded w-full py-3 px-4 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-500 transition-colors"
                    id="username"
                    type="text"
                    placeholder={TIPOS[tipo].placeholder}
                    disabled={loading}
                    maxLength={TIPOS[tipo].maxLength}
                    autoComplete="username"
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
                    Contraseña <Obligatorio />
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
                      autoComplete="current-password"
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
                  className="btn btn-primario btn-grande w-full"
                >
                  <span>
                    {loading ? "INICIANDO SESIÓN..." : "INGRESAR"}
                  </span>
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-auto">
              <div className="bg-gray-50 p-4 rounded-lg text-center transition-colors hover:bg-gray-100">
                <p className="text-gray-700 mb-2">
                  Si aún no has creado tu cuenta
                </p>
                <a
                  onClick={handleNavigation("/registro")}
                  className="text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Regístrate aquí »
                </a>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg text-center transition-colors hover:bg-gray-100">
                <p className="text-gray-700 mb-2">
                  ¿Olvidaste tu contraseña?
                </p>
                <a
                  onClick={handleForgotPassword}
                  className="text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Recuperar contraseña »
                </a>
              </div>
            </div>
            </div>
          </div>

          {/* Right Panel - Information */}
          <div className="md:w-1/2 p-8 pt-0 md:pt-8 md:pl-4 flex flex-col justify-between gap-6">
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
                Cómo postular
              </h3>
              <ul className="list-disc pl-5 space-y-2 text-gray-700">
                <li>Paso 1: Elige RUT o Pasaporte, según con cuál te registraste.</li>
                <li>Paso 2: Ingresa tu RUT o pasaporte y tu contraseña.</li>
                <li>Paso 3: Completa o actualiza tu perfil.</li>
                <li>
                  Paso 4: Ingresa a Concursos Abiertos y elige el concurso al
                  que deseas postular.
                </li>
              </ul>
            </div>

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
                  +56 43 238 0004
                </p>
              </div>
            </div>
            <div className="bg-blue-700 p-4 rounded-lg text-center">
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
