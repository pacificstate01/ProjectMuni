/**
 * How required fields are marked in every form: a red asterisk after the label,
 * explained by the legend at the top of the form ("Los campos marcados con *
 * son obligatorios"). Screen readers hear "obligatorio" instead of "*".
 */

// The red asterisk after a required field's label
export const Obligatorio = () => (
  <>
    <span className="text-red-600 font-bold ml-1" aria-hidden="true" title="Campo obligatorio">*</span>
    <span className="sr-only"> (obligatorio)</span>
  </>
);

// Legend at the top of a form
export const LeyendaObligatorios = ({ className = "" }) => (
  <p className={`text-sm text-gray-700 bg-red-50 border border-red-200 rounded-md px-3 py-2 ${className}`}>
    Los campos marcados con <span className="text-red-600 font-bold" aria-hidden="true">*</span>
    <span className="sr-only">un asterisco</span> son obligatorios.
  </p>
);

/**
 * A label text with its asterisk in red: a trailing "*" in the text (e.g.
 * "1. Monto Total solicitado: *") or `obligatorio` adds it.
 */
export const TextoEtiqueta = ({ texto, obligatorio = false }) => {
  if (typeof texto !== "string") {
    return <>{texto}{obligatorio && <Obligatorio />}</>;
  }
  const conAsterisco = /\s*\*\s*$/.test(texto);
  return (
    <>
      {conAsterisco ? texto.replace(/\s*\*\s*$/, "") : texto}
      {(conAsterisco || obligatorio) && <Obligatorio />}
    </>
  );
};
