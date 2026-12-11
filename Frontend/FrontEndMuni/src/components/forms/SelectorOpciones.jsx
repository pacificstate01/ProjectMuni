/**
 * Two-option switch (RUT / Pasaporte, Persona natural / jurídica), the same on
 * the sign-up and the login pages. `opciones` = [{ valor, texto }].
 */
const SelectorOpciones = ({ opciones, valor, onChange, nombre, disabled = false }) => (
  <div role="radiogroup" aria-label={nombre} className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
    {opciones.map((o) => (
      <button
        key={o.valor}
        type="button"
        role="radio"
        aria-checked={valor === o.valor}
        onClick={() => onChange(o.valor)}
        disabled={disabled}
        className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
          valor === o.valor ? "bg-white text-blue-700 shadow-sm" : "text-gray-600 hover:text-gray-900"
        }`}
      >
        {o.texto}
      </button>
    ))}
  </div>
);

export default SelectorOpciones;
