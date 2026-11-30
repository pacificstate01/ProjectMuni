import Campo from "./Campo";
import { TextoEtiqueta } from "./Obligatorio";

/**
 * FormTextarea — Reusable textarea with label and error display.
 */
const FormTextarea = ({
  label,
  name,
  value,
  onChange,
  error,
  rows = 4,
  placeholder = "",
  maxLength,
  required = false,
  className = "",
  disabled = false,
}) => {
  return (
    <Campo name={name} className={`space-y-2 ${className}`}>
      {label && (
        <label className="block mb-2 text-sm font-medium text-gray-900">
          <TextoEtiqueta texto={label} obligatorio={required} />
        </label>
      )}
      <textarea
        name={name}
        value={value || ""}
        onChange={onChange}
        rows={rows}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        className={`block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border focus:ring-blue-500 focus:border-blue-500 ${
          error ? "border-red-500" : "border-gray-300"
        } ${disabled ? "bg-gray-100 cursor-not-allowed" : ""}`}
      />
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </Campo>
  );
};

export default FormTextarea;
