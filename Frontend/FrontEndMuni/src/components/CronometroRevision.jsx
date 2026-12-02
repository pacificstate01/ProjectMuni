import { useEffect, useState } from "react";
import { formatDuracion } from "../utils/formHelpers";

/**
 * Review clock, always visible while a postulación is "en revisión". It runs
 * from "Iniciar revisión" until the decision. `inicioMs` is the start in this
 * computer's time, computed from the seconds the server says have elapsed, so a
 * wrong local clock or reloading the page doesn't change it.
 */
const CronometroRevision = ({ inicioMs, revisor, esPropio }) => {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="sticky top-0 z-[60] mb-6 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2 bg-purple-700 text-white shadow-md">
      <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-2 text-sm">
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>
            {esPropio ? "Tu tiempo de revisión" : `Tiempo de revisión de ${revisor || "otro revisor"}`}
            <span className="hidden sm:inline text-purple-200"> · corre hasta que se tome una decisión</span>
          </span>
        </div>
        <span className="font-mono text-2xl font-bold tabular-nums tracking-wider" role="timer" aria-live="off">
          {formatDuracion((ahora - inicioMs) / 1000)}
        </span>
      </div>
    </div>
  );
};

export default CronometroRevision;
