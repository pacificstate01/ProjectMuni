/** True if every flagged field of the step already has a new saved value. */
// eslint-disable-next-line react-refresh/only-export-components
export const pasoCorregido = (campos) => Object.values(campos).every((c) => c.corregido);

/**
 * SubsanacionBanner — tells the applicant which fields the reviewer flagged
 * and lets them jump to each step that needs corrections.
 */
const SubsanacionBanner = ({ camposObservados, currentStep, onGoToStep }) => {
  if (!camposObservados) return null;

  const pasos = Object.keys(camposObservados).sort();
  const total = pasos.reduce((acc, paso) => acc + Object.keys(camposObservados[paso]).length, 0);

  if (pasos.every((paso) => pasoCorregido(camposObservados[paso]))) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-md p-4 mx-8 mt-4">
        <h3 className="text-green-800 font-semibold">✓ Correcciones guardadas</h3>
        <p className="text-green-700 text-sm mt-1">
          Ya cambió todos los campos observados. Presione &quot;Enviar correcciones&quot; para terminar este formulario.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-red-50 border border-red-200 rounded-md p-4 mx-8 mt-4">
      <h3 className="text-red-800 font-semibold">
        Subsanación: debe corregir {total} {total === 1 ? "campo" : "campos"}
      </h3>
      <p className="text-red-700 text-sm mt-1">
        Solo puede editar los campos marcados en rojo. El resto del formulario está bloqueado. Al terminar, presione &quot;Enviar correcciones&quot;.
      </p>
      <div className="flex flex-wrap gap-2 mt-3">
        {pasos.map((paso) => {
          const count = Object.keys(camposObservados[paso]).length;
          return (
            <button
              key={paso}
              type="button"
              onClick={() => onGoToStep(paso.replace("paso", ""))}
              className={`text-xs font-semibold px-3 py-1 rounded-full border transition-colors ${
                currentStep === paso
                  ? "bg-red-600 text-white border-red-600"
                  : pasoCorregido(camposObservados[paso])
                  ? "bg-white text-green-700 border-green-400 hover:bg-green-100"
                  : "bg-white text-red-700 border-red-300 hover:bg-red-100"
              }`}
            >
              {pasoCorregido(camposObservados[paso]) ? "✓ " : ""}{paso.replace("paso", "Paso ")}: {count} {count === 1 ? "campo" : "campos"}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SubsanacionBanner;
