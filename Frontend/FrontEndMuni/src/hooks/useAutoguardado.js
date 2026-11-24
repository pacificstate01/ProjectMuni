import { useRef, useState } from "react";

/**
 * Saves the draft when the applicant moves between steps. `guardar` does the
 * request; a failure never blocks the navigation. `error` is the message of the
 * last failed save, or null: a successful save shows nothing.
 */
const useAutoguardado = (guardar) => {
  const enCurso = useRef(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const autoguardar = async () => {
    if (enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    try {
      await guardar();
      setError(null);
    } catch (err) {
      console.error("Error al guardar el borrador automáticamente:", err);
      const detalle = err.response?.data?.detail;
      setError(`No se pudo guardar el borrador${detalle ? `: ${detalle}` : "."}`);
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  };

  return { autoguardar, guardando, error };
};

export default useAutoguardado;
