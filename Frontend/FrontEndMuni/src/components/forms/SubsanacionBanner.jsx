/**
 * SubsanacionBanner — tells the applicant which fields the reviewer flagged
 * and lets them jump to each step that needs corrections.
 */
const SubsanacionBanner = ({ camposObservados, currentStep, onGoToStep }) => {
  if (!camposObservados) return null;

  const pasos = Object.keys(camposObservados).sort();
  const total = pasos.reduce((acc, paso) => acc + Object.keys(camposObservados[paso]).length, 0);

  return (
    <div className="bg-red-50 border border-red-200 rounded-md p-4 mx-8 mt-4">
      <h3 className="text-red-800 font-semibold">
        Subsanación: debe corregir {total} {total === 1 ? "campo" : "campos"}
      </h3>
      <p className="text-red-700 text-sm mt-1">
        Solo puede editar los campos marcados en rojo. El resto del formulario está bloqueado.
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
                  : "bg-white text-red-700 border-red-300 hover:bg-red-100"
              }`}
            >
              {paso.replace("paso", "Paso ")}: {count} {count === 1 ? "campo" : "campos"}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SubsanacionBanner;
