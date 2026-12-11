import Campo from "./Campo";
import { TextoEtiqueta } from "./Obligatorio";
import { formatearCuerpoRut, dvTecleado, separarRut, unirRut, errorRut } from "../../utils/formHelpers";

/**
 * Chilean RUT in two boxes: the number (digits only, shown with its dots) and
 * the verification digit (0-9 or K), which the applicant types and the field
 * checks as soon as it is there. Pasting a whole RUT ("12.345.678-5") into
 * either box fills both. `onChange` receives { cuerpo, dv, rut }, e.g.
 * { cuerpo: "12.345.678", dv: "5", rut: "12.345.678-5" }.
 */
export const EntradaRut = ({ cuerpo = "", dv = "", onChange, error, compacto = false, etiqueta = "RUT", disabled = false }) => {
  const cambiar = (nuevoCuerpo, nuevoDv) =>
    onChange({ cuerpo: nuevoCuerpo, dv: nuevoDv, rut: unirRut(nuevoCuerpo, nuevoDv) });

  // Typing over the digit replaces it (dvTecleado)
  const escribirDv = (e) => cambiar(cuerpo, dvTecleado(e.target.value, e.target.selectionStart, dv));

  // A whole RUT goes to both boxes; a plain number or a lone digit is pasted as usual
  const pegar = (e) => {
    const partes = separarRut(e.clipboardData.getData("text"));
    if (!partes.cuerpo || !partes.dv) return;
    e.preventDefault();
    cambiar(partes.cuerpo, partes.dv);
  };

  // Checked as soon as the digit is typed; an error from the step takes its place
  const aviso = dv && !error ? errorRut(cuerpo, dv) : null;
  const borde = error || aviso ? "border-red-500" : "border-gray-300";
  const mensaje = aviso || (compacto && typeof error === "string" ? error : "");

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1">
        <input
          type="text"
          inputMode="numeric"
          value={cuerpo}
          onChange={(e) => cambiar(formatearCuerpoRut(e.target.value), dv)}
          onPaste={pegar}
          placeholder="12.345.678"
          maxLength={10}
          disabled={disabled}
          aria-label={`${etiqueta}: número, sin el dígito verificador`}
          aria-invalid={Boolean(error || aviso)}
          className={`min-w-0 border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${borde} ${
            compacto ? "w-full px-2 py-1" : "flex-1 px-3 py-2"
          }`}
          style={{ color: "#000" }}
        />
        <span className={`font-bold text-gray-500 ${compacto ? "" : "text-lg"}`}>-</span>
        <input
          type="text"
          value={dv}
          onChange={escribirDv}
          onPaste={pegar}
          placeholder="DV"
          maxLength={2}
          disabled={disabled}
          autoComplete="off"
          aria-label={`${etiqueta}: dígito verificador`}
          aria-invalid={Boolean(error || aviso)}
          className={`w-12 shrink-0 border rounded-md bg-white text-center font-bold uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 ${borde} ${
            compacto ? "py-1 text-sm" : "px-2 py-2"
          }`}
          style={{ color: "#000" }}
        />
      </div>
      {mensaje && <p className="text-red-500 text-xs mt-1">{mensaje}</p>}
    </div>
  );
};

/** The same with its label, error message and a hint, like CampoTelefono */
const CampoRut = ({ label, name = "rut", cuerpo, dv, onChange, error, required = false, className = "", disabled = false }) => (
  <Campo name={name} className={`space-y-2 ${className}`}>
    {label && (
      <label className="block text-sm font-medium text-gray-700">
        <TextoEtiqueta texto={label} obligatorio={required} />
      </label>
    )}
    <EntradaRut cuerpo={cuerpo} dv={dv} onChange={onChange} error={error} disabled={disabled} />
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    <p className="text-xs text-gray-500">Escriba el número y, a la derecha, su dígito verificador (0 a 9 o K).</p>
  </Campo>
);

export default CampoRut;
