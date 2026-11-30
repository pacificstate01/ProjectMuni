import Campo from "./Campo";
import { TextoEtiqueta } from "./Obligatorio";

/**
 * FormSelect — Reusable select dropdown with label and error display.
 */
const FormSelect = ({
  label,
  name,
  value,
  onChange,
  error,
  options = [],
  placeholder = "Seleccione una opción",
  required = false,
  className = "",
  disabled = false,
}) => {
  return (
    <Campo name={name} className={`space-y-2 ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700">
          <TextoEtiqueta texto={label} obligatorio={required} />
        </label>
      )}
      <select
        name={name}
        value={value || ""}
        onChange={onChange}
        disabled={disabled}
        className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
          error ? "border-red-500" : "border-gray-300"
        } ${disabled ? "bg-gray-100 cursor-not-allowed" : ""}`}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((opt) => {
          // Support both string[] and {value, label}[]
          const optValue = typeof opt === "string" ? opt : opt.value;
          const optLabel = typeof opt === "string" ? opt : opt.label;
          return (
            <option key={optValue} value={optValue}>
              {optLabel}
            </option>
          );
        })}
      </select>
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </Campo>
  );
};

export default FormSelect;
