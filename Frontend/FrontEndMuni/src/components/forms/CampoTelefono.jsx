import Campo from "./Campo";
import { TextoEtiqueta } from "./Obligatorio";
import { celular, agruparCelular } from "../../utils/formHelpers";

/**
 * Chilean mobile input: "+56 9" is fixed and the applicant types the other 8
 * digits, which is what `onChange` receives (and what is stored: "12345678").
 * Pasting a whole number ("+56 9 1234 5678") also works.
 */
export const EntradaCelular = ({ value, onChange, error, name, compacto = false }) => (
  <div
    className={`flex items-stretch overflow-hidden bg-white ${
      compacto ? "" : `rounded-md border ${error ? "border-red-500" : "border-gray-300"}`
    } focus-within:ring-2 focus-within:ring-blue-500 ${compacto && error ? "bg-red-50" : ""}`}
  >
    <span className={`flex items-center px-2.5 bg-gray-100 text-gray-600 text-sm font-medium select-none whitespace-nowrap ${compacto ? "" : "border-r border-gray-300"}`}>
      +56 9
    </span>
    <input
      type="text"
      inputMode="numeric"
      name={name}
      value={agruparCelular(celular(value))}
      onChange={(e) => onChange(celular(e.target.value))}
      onPaste={(e) => {
        e.preventDefault();
        onChange(celular(e.clipboardData.getData("text")));
      }}
      placeholder="1234 5678"
      maxLength={9}
      aria-label="Celular: 8 dígitos después de +56 9"
      className={`w-full min-w-0 px-3 py-2 focus:outline-none bg-transparent ${compacto ? "text-sm" : ""}`}
      style={{ color: "#000" }}
    />
  </div>
);

/** The same with its label and error message, like FormInput */
const CampoTelefono = ({ label, name, value, onChange, error, required = false, className = "" }) => (
  <Campo name={name} className={`space-y-2 ${className}`}>
    {label && (
      <label className="block text-sm font-medium text-gray-700">
        <TextoEtiqueta texto={label} obligatorio={required} />
      </label>
    )}
    <EntradaCelular name={name} value={value} onChange={onChange} error={error} />
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </Campo>
);

export default CampoTelefono;
