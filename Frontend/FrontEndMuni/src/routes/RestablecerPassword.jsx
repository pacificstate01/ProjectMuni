import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { authAPI } from "../services/api";

// Step 2 of password recovery: the link from the email lands here
const RestablecerPassword = () => {
  const { uid, token } = useParams();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await authAPI.confirmPasswordReset({ uid, token, new_password: password, confirm_password: confirm });
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.error || "No se pudo restablecer la contraseña. Intente nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "border border-gray-300 rounded w-full py-3 px-4 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Nueva contraseña</h1>
        {done ? (
          <>
            <p className="text-gray-600 mb-6">
              Su contraseña fue actualizada. Por seguridad se cerraron todas las sesiones abiertas.
            </p>
            <Link to="/" className="text-blue-600 font-semibold hover:underline">
              Ir al inicio de sesión »
            </Link>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <p className="text-gray-600 mb-6">
              Use al menos 8 caracteres, sin que sea solo números ni una contraseña común.
            </p>
            <label htmlFor="password" className="block text-gray-700 text-sm font-bold mb-2">
              Nueva contraseña
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              className={inputClass}
            />
            <label htmlFor="confirm" className="block text-gray-700 text-sm font-bold mb-2 mt-4">
              Repetir contraseña
            </label>
            <input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={loading}
              className={inputClass}
            />
            {error && (
              <p className="text-red-500 text-sm mt-3">
                {error}{" "}
                {error.includes("expiró") && (
                  <Link to="/recuperar" className="underline">
                    Solicitar un nuevo enlace
                  </Link>
                )}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-6 py-3 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Guardando..." : "Guardar contraseña"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default RestablecerPassword;
