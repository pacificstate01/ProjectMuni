import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";
import { authAPI } from "../services/api";
import { REQUISITOS_PASSWORD } from "../utils/formHelpers";

const PasswordInput = ({ id, label, value, onChange, disabled }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="mb-4">
      <label htmlFor={id} className="block text-gray-700 text-sm font-bold mb-2">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="border border-gray-300 rounded w-full py-3 pl-4 pr-12 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          disabled={disabled}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
        >
          {visible ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
};

// Step 2 of password recovery: the link from the email lands here. A staff
// account's link carries ?personal=1 (usted, and back to /admin); the server's
// answer confirms it after the change.
const RestablecerPassword = () => {
  const { uid, token } = useParams();
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [personal, setPersonal] = useState(params.get("personal") === "1");
  const t = (tu, usted) => (personal ? usted : tu);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const faltantes = REQUISITOS_PASSWORD.filter((req) => !req.cumple(password)).map((req) => req.texto.toLowerCase());
    if (faltantes.length > 0) {
      setError(`La contraseña debe tener: ${faltantes.join(", ")}.`);
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const { data } = await authAPI.confirmPasswordReset({ uid, token, new_password: password, confirm_password: confirm });
      setPersonal(Boolean(data?.es_personal));
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.error || t("No se pudo restablecer la contraseña. Intenta nuevamente.",
                                              "No se pudo restablecer la contraseña. Intente nuevamente."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Nueva contraseña</h1>
        {done ? (
          <>
            <p className="text-gray-600 mb-6">
              {t("Tu contraseña fue actualizada.", "Su contraseña fue actualizada.")} Por seguridad se cerraron todas
              las sesiones abiertas.
            </p>
            <Link to={personal ? "/admin" : "/"} className="text-blue-600 font-semibold hover:underline">
              {personal ? "Ir al acceso de funcionarios »" : "Ir al inicio de sesión »"}
            </Link>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <PasswordInput id="password" label="Nueva contraseña" value={password} onChange={setPassword} disabled={loading} />
            <PasswordInput id="confirm" label="Repetir contraseña" value={confirm} onChange={setConfirm} disabled={loading} />
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h2 className="text-sm font-medium text-blue-800 mb-2">Requisitos de la contraseña:</h2>
              <ul className="text-xs text-blue-700 space-y-1">
                {REQUISITOS_PASSWORD.map((req) => (
                  <li key={req.texto} className={req.cumple(password) ? "text-green-600" : ""}>✓ {req.texto}</li>
                ))}
              </ul>
            </div>
            {error && (
              <p className="text-red-500 text-sm mt-3">
                {error}{" "}
                {error.includes("expiró") && (
                  <Link to={personal ? "/recuperar?personal=1" : "/recuperar"} className="underline">
                    Solicitar un nuevo enlace
                  </Link>
                )}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primario btn-grande w-full mt-6"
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
