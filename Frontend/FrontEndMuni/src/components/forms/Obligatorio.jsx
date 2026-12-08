/**
 * How required fields are marked in every form: a red asterisk after the label,
 * explained by the legend at the top of the form ("* Campo obligatorio").
 * Screen readers hear "obligatorio" instead of "*".
 */

// The red asterisk after a required field's label
export const Obligatorio = () => (
  <>
    <span className="text-red-600 font-bold ml-1" aria-hidden="true" title="Campo obligatorio">*</span>
    <span className="sr-only"> (obligatorio)</span>
  </>
);

// Legend at the top of a form: a small red box only as wide as its text, centered.
// Screen readers already hear "obligatorio" on each field, so they skip it.
export const LeyendaObligatorios = ({ className = "" }) => (
  <p className={`mx-auto w-fit text-sm text-gray-700 bg-red-50 border border-red-200 rounded-md px-4 py-2 ${className}`} aria-hidden="true">
    <span className="text-red-600 font-bold">*</span> Campo obligatorio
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
