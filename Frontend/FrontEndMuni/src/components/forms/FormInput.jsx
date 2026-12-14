import Campo from "./Campo";
import { TextoEtiqueta } from "./Obligatorio";

/**
 * FormInput — Reusable text/email/number input with label and error display.
 * 
 * Replaces the ~8-line pattern that was copy-pasted 50+ times across form files:
 *   <div className="space-y-2">
 *     <label>...</label>
 *     <input className={`... ${error ? "border-red-500" : "border-gray-300"}`} />
 *     {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
 *   </div>
 */
const FormInput = ({
  label,
  name,
  value,
  onChange,
  error,
  type = "text",
  placeholder = "",
  maxLength,
  required = false,
  className = "",
  inputMode,
  disabled = false,
}) => {
  return (
    <Campo name={name} className={`space-y-2 ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700">
          <TextoEtiqueta texto={label} obligatorio={required} />
        </label>
      )}
      <input
        type={type}
        name={name}
        value={value || ""}
        onChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        disabled={disabled}
        className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
          error ? "border-red-500" : "border-gray-300"
        } ${disabled ? "bg-gray-200 text-gray-500 cursor-not-allowed" : ""}`}
      />
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </Campo>
  );
};

export default FormInput;
