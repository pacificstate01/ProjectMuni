import { useState } from "react";
import { Link } from "react-router-dom";
import { authAPI } from "../services/api";
import { isValidEmail } from "../utils/formHelpers";

// Step 1 of password recovery: the user asks for a reset link by email
const RecuperarPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email.trim())) {
      setError("Ingrese un correo electrónico válido.");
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
          ? "Demasiadas solicitudes. Espere un momento e intente nuevamente."
          : "No se pudo procesar la solicitud. Intente nuevamente."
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
              Si el correo <strong>{email.trim()}</strong> está registrado, recibirá un enlace para crear una nueva
              contraseña. El enlace es válido por 2 horas. Revise también su carpeta de spam.
            </p>
            <Link to="/" className="text-blue-600 font-semibold hover:underline">
              « Volver al inicio de sesión
            </Link>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <p className="text-gray-600 mb-6">
              Ingrese el correo electrónico de su cuenta y le enviaremos un enlace para restablecer su contraseña.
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
              placeholder="ejemplo@correo.cl"
              className="border border-gray-300 rounded w-full py-3 px-4 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-6 py-3 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Enviando..." : "Enviar enlace"}
            </button>
            <div className="mt-4 text-center">
              <Link to="/" className="text-sm text-blue-600 hover:underline">
                « Volver al inicio de sesión
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default RecuperarPassword;
