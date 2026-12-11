import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authAPI } from "../services/api";
import { isValidEmail } from "../utils/formHelpers";

// Step 1 of password recovery: the user asks for a reset link by email.
// Applicants come from the login (tú); staff from /admin with ?personal=1 (usted),
// and the page takes each back to where they sign in.
const RecuperarPassword = () => {
  const [params] = useSearchParams();
  const personal = params.get("personal") === "1";
  const t = (tu, usted) => (personal ? usted : tu);
  const volver = personal ? "/admin" : "/";
  const textoVolver = personal ? "« Volver al acceso de funcionarios" : "« Volver al inicio de sesión";

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email.trim())) {
      setError(t("Ingresa un correo electrónico válido.", "Ingrese un correo electrónico válido."));
      return;
    }
    setError("");
    setLoading(true);
    try {
      await authAPI.requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(
        err.response?.status === 429
          ? t("Demasiadas solicitudes. Espera un momento e intenta nuevamente.",
              "Demasiadas solicitudes. Espere un momento e intente nuevamente.")
          : t("No se pudo procesar la solicitud. Intenta nuevamente.",
              "No se pudo procesar la solicitud. Intente nuevamente.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Recuperar contraseña</h1>
        {sent ? (
          <>
            <p className="text-gray-600 mb-6">
              {t("Si el correo ", "Si el correo ")}<strong>{email.trim()}</strong>
              {t(
                " está registrado, recibirás un enlace para crear una nueva contraseña. El enlace es válido por 2 horas. Revisa también tu carpeta de spam.",
                " está registrado, recibirá un enlace para crear una nueva contraseña. El enlace es válido por 2 horas. Revise también su carpeta de spam."
              )}
            </p>
            <Link to={volver} className="text-blue-600 font-semibold hover:underline">
              {textoVolver}
            </Link>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <p className="text-gray-600 mb-6">
              {t(
                "Ingresa el correo electrónico de tu cuenta y te enviaremos un enlace para restablecer tu contraseña.",
                "Ingrese el correo electrónico de su cuenta y le enviaremos un enlace para restablecer su contraseña."
              )}
            </p>
            <label htmlFor="email" className="block text-gray-700 text-sm font-bold mb-2">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              placeholder={personal ? "nombre@muni.cl" : "ejemplo@correo.cl"}
              className="border border-gray-300 rounded w-full py-3 px-4 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primario btn-grande w-full mt-6"
            >
              {loading ? "Enviando..." : "Enviar enlace"}
            </button>
            <div className="mt-4 text-center">
              <Link to={volver} className="text-sm text-blue-600 hover:underline">
                {textoVolver}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default RecuperarPassword;
