import { useCampoObservado } from "../../context/SubsanacionContext";

/**
 * Campo — wraps a form field so it follows the subsanación rules.
 *
 * Outside of subsanación it renders a plain wrapper. During subsanación, a
 * field the reviewer did not flag is rendered inside a disabled <fieldset>
 * (which disables every input, select, textarea and button in it), and a
 * flagged field is highlighted with the reviewer's reason.
 */
const Campo = ({ name, className = "", children }) => {
  const { activo, bloqueado, observado, corregido, motivo } = useCampoObservado(name);

  if (!activo) return <div className={className}>{children}</div>;

  return (
    <fieldset
      disabled={bloqueado}
      className={`min-w-0 ${className} ${bloqueado ? "campo-bloqueado" : ""} ${
        observado ? `rounded-md ring-2 p-2 ${corregido ? "ring-green-400 bg-green-50" : "ring-red-400 bg-red-50"}` : ""
      }`}
    >
      {motivo !== null && (
        <p className="mb-1 text-xs font-semibold text-red-700">
          {corregido ? "✓ Corregido. Observación: " : "⚠ Corregir: "}{motivo || "el revisor marcó este campo como incorrecto"}
        </p>
      )}
      {children}
    </fieldset>
  );
};

export default Campo;
